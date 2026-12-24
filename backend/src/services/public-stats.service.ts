import { BadRequestException, Injectable } from "@nestjs/common";
import { CompetitionData, MatchData, PlayerCardData, SportsDataRepository } from "../repositories/sports-data.repository";
import { PlayerRecordRow, PublicStatsRepository } from "../repositories/public-stats.repository";
import { MatchdayCalendarService } from "./matchday-calendar.service";
import { findNext, Matchday, windowStart } from "./matchday-rules";
import { scorePlayerMatchday } from "./scoring/player-scoring";
import { MatchStats } from "./scoring/position-scoring.strategy";
import { DEFAULT_SCORING, DOMESTIC_ZONES } from "../config/scoring.constants";
import { PositionGroup } from "../config/league.constants";
import {
    FORM_MATCHDAYS, FORM_PLAYERS_LIMIT, LEADERS_LIMIT, PUBLIC_STATS_CACHE_TTL_MS, TEAM_OF_THE_MATCHDAY_FORMATION,
    TEAM_OF_THE_MATCHDAY_SHAPE
} from "../config/public-stats.constants";
import {
    FixtureDTO, FormPlayersDTO, LeaderDTO, LeadersDTO, MostPickedDTO, NextMatchdayDTO, PlayerRecordDTO,
    PublicCompetitionDTO, PublicCountersDTO, PublicPlayerDTO, PublicStatsDTO, RecordsDTO, TeamOfTheMatchdayDTO
} from "../dtos/public/public-stats.dto";

// Points of each player (external id) on a closed matchday, with the default scoring
interface ScoredMatchday {
    matchday: Matchday;
    points: Map<number, number>;
    positions: Map<number, PositionGroup>;
}

// What every section needs: the competitions, the ones chosen in the filter, the global calendar and the moment
interface StatsContext {
    competitions: Map<number, CompetitionData>;
    selectedIds: number[];
    filter: number | null;
    calendar: Matchday[];
    now: Date;
}

// Statistics of the public page, computed from the real matches and the closed matchdays of every league
@Injectable()
export class PublicStatsService {
    // One entry per variant ("all" or a competition id). The promise is kept, so the requests that arrive while it is
    // being computed share it.
    private readonly cache = new Map<string, {createdAt: number; stats: Promise<PublicStatsDTO>}>();

    constructor(
        private readonly sportsDataRepository: SportsDataRepository,
        private readonly publicStatsRepository: PublicStatsRepository,
        private readonly matchdayCalendarService: MatchdayCalendarService
    ) {}

    getStats(competitionId?: number): Promise<PublicStatsDTO> {
        const key = competitionId === undefined ? 'all' : String(competitionId);
        const cached = this.cache.get(key);
        if (cached && Date.now() - cached.createdAt < PUBLIC_STATS_CACHE_TTL_MS) {
            return cached.stats;
        }

        // Kept before anything is awaited, so a request that arrives meanwhile waits for this one
        const entry = {createdAt: Date.now(), stats: this.build(competitionId ?? null)};
        this.cache.set(key, entry);
        // A failure (also an unknown competition) is not kept, so the next request tries again
        entry.stats.catch(() => {
            if (this.cache.get(key) === entry) this.cache.delete(key);
        });
        return entry.stats;
    }

    private async build(filter: number | null): Promise<PublicStatsDTO> {
        const competitions = await this.sportsDataRepository.findCompetitions();
        if (filter !== null && !competitions.some((competition) => competition.id === filter)) {
            throw new BadRequestException('The competition does not exist');
        }

        const allIds = competitions.map((competition) => competition.id);
        const context: StatsContext = {
            competitions: new Map(competitions.map((competition) => [competition.id, competition])),
            selectedIds: filter === null ? allIds : [filter],
            filter,
            calendar: await this.matchdayCalendarService.getCalendar(allIds),
            now: this.matchdayCalendarService.now()
        };

        const [counters, scored, nextMatchday, leaders, records] = await Promise.all([
            this.counters(allIds, context.now),
            this.lastClosedMatchdays(context),
            this.nextMatchday(context),
            this.leaders(context),
            this.records(context)
        ]);

        return {
            generatedAt: new Date(),
            clockOffsetMs: this.matchdayCalendarService.clockOffsetMs,
            competitionId: filter,
            // Sorted by name, as they are read
            competitions: competitions.map(({id, name, logo}): PublicCompetitionDTO => ({id, name, logo})),
            counters,
            formPlayers: await this.formPlayers(scored, context),
            teamOfTheMatchday: await this.teamOfTheMatchday(scored.at(-1) ?? null, context),
            nextMatchday,
            leaders,
            records
        };
    }

    private async counters(allIds: number[], now: Date): Promise<PublicCountersDTO> {
        const [app, matchesWithStats] = await Promise.all([
            this.publicStatsRepository.countAll(),
            this.sportsDataRepository.countMatchesWithStats(allIds, now)
        ]);
        return {...app, competitions: allIds.length, matchesWithStats};
    }

    /**
     * The last FORM_MATCHDAYS closed matchdays of the global calendar with matches of the chosen competitions, the oldest
     * first. A matchday counts once it has ended and the stats of all those matches are loaded.
     */
    private async lastClosedMatchdays(context: StatsContext): Promise<ScoredMatchday[]> {
        const ended = context.calendar.filter((matchday) => matchday.endsAt.getTime() <= context.now.getTime()).reverse();
        const closed: {matchday: Matchday; matches: MatchData[]}[] = [];
        for (const matchday of ended) {
            if (closed.length === FORM_MATCHDAYS) break;
            const matches = await this.sportsDataRepository.findMatchesBetween(context.selectedIds, matchday.locksAt, matchday.endsAt);
            if (matches.length > 0 && matches.every((match) => match.statsSynced)) {
                closed.push({matchday, matches});
            }
        }
        closed.reverse();

        const stats = await Promise.all(closed.map(({matches}) =>
            this.sportsDataRepository.findPlayerMatchStats(matches.map((match) => match.externalId))
        ));
        const positions = await this.sportsDataRepository.findPositionGroups([
            ...new Set(stats.flat().map((item) => item.playerId))
        ]);
        return closed.map(({matchday}, index) => ({matchday, points: scoreMatchday(stats[index], positions), positions}));
    }

    private async formPlayers(scored: ScoredMatchday[], context: StatsContext): Promise<FormPlayersDTO> {
        const totals = new Map<number, number[]>();
        scored.forEach(({points}, index) => {
            for (const [playerId, value] of points) {
                const byMatchday = totals.get(playerId) ?? new Array<number>(scored.length).fill(0);
                byMatchday[index] = value;
                totals.set(playerId, byMatchday);
            }
        });

        const best = [...totals.entries()]
            .map(([playerId, byMatchday]) => ({playerId, byMatchday, total: sum(byMatchday)}))
            .sort((a, b) => b.total - a.total || a.playerId - b.playerId)
            .slice(0, FORM_PLAYERS_LIMIT);
        const cards = await this.sportsDataRepository.findPlayerCards(best.map((player) => player.playerId));

        return {
            matchdays: scored.map(({matchday}) => matchday.number),
            players: best.map(({playerId, byMatchday, total}) => ({
                ...this.publicPlayer(playerId, cards.get(playerId), context),
                pointsByMatchday: byMatchday,
                total
            }))
        };
    }

    // Best 4-3-3 of the last closed matchday: the players with the most points of each position
    private async teamOfTheMatchday(scored: ScoredMatchday | null, context: StatsContext): Promise<TeamOfTheMatchdayDTO | null> {
        if (!scored || scored.points.size === 0) return null;
        const {positions} = scored;
        const ranked = [...scored.points.entries()].sort(([idA, a], [idB, b]) => b - a || idA - idB);

        const chosen = (Object.entries(TEAM_OF_THE_MATCHDAY_SHAPE) as [PositionGroup, number][]).flatMap(([position, size]) =>
            ranked.filter(([playerId]) => positions.get(playerId) === position).slice(0, size)
        );
        const cards = await this.sportsDataRepository.findPlayerCards(chosen.map(([playerId]) => playerId));

        return {
            matchday: scored.matchday.number,
            formation: TEAM_OF_THE_MATCHDAY_FORMATION,
            total: sum(chosen.map(([, points]) => points)),
            players: chosen.map(([playerId, points]) => ({...this.publicPlayer(playerId, cards.get(playerId), context), points}))
        };
    }

    private async nextMatchday(context: StatsContext): Promise<NextMatchdayDTO | null> {
        const next = findNext(context.calendar, context.now);
        if (!next) return null;

        const fixtures = await this.sportsDataRepository.findFixturesBetween([...context.competitions.keys()], next.locksAt, next.endsAt);
        const teamIds = fixtures.flatMap((fixture) => [fixture.homeTeamId, fixture.awayTeamId]).filter((id) => id !== null);
        const teams = await this.sportsDataRepository.findTeams([...new Set(teamIds)]);
        const teamOf = (id: number | null) => (id === null ? null : teams.get(id) ?? null);

        const matches: FixtureDTO[] = fixtures.map((fixture) => ({
            date: fixture.date,
            competitionId: fixture.competitionId,
            competitionName: context.competitions.get(fixture.competitionId)?.name ?? null,
            round: fixture.round,
            home: teamOf(fixture.homeTeamId),
            away: teamOf(fixture.awayTeamId)
        }));
        return {number: next.number, locksAt: next.locksAt, endsAt: next.endsAt, matches};
    }

    // Top goal scorers and assisters of the chosen competitions, counting the matches already played
    private async leaders(context: StatsContext): Promise<LeadersDTO> {
        const played = await this.sportsDataRepository.findMatchesBetween(context.selectedIds, new Date(0), context.now);
        const totals = await this.sportsDataRepository.findSeasonTotals(
            played.filter((match) => match.statsSynced).map((match) => match.externalId)
        );

        const top = (value: (item: {goals: number; assists: number}) => number) => totals
            .filter((item) => value(item) > 0)
            .sort((a, b) => value(b) - value(a) || a.playerId - b.playerId)
            .slice(0, LEADERS_LIMIT);
        const goals = top((item) => item.goals);
        const assists = top((item) => item.assists);
        const cards = await this.sportsDataRepository.findPlayerCards([...goals, ...assists].map((item) => item.playerId));

        const toLeader = (playerId: number, value: number): LeaderDTO =>
            ({...this.publicPlayer(playerId, cards.get(playerId), context), value});
        return {
            goals: goals.map((item) => toLeader(item.playerId, item.goals)),
            assists: assists.map((item) => toLeader(item.playerId, item.assists))
        };
    }

    // Records of every league. They do not depend on the filter and never show a user or a fantasy team.
    private async records(context: StatsContext): Promise<RecordsDTO> {
        const [bestTeamMatchday, bestPlayer, bestCaptain, mostPicked] = await Promise.all([
            this.publicStatsRepository.findBestTeamPoints(),
            this.publicStatsRepository.findBestPlayerScore(false),
            this.publicStatsRepository.findBestPlayerScore(true),
            this.mostPicked(context)
        ]);
        const cards = await this.sportsDataRepository.findPlayerCards(
            [bestPlayer, bestCaptain].filter((row) => row !== null).map((row) => row.externalPlayerId)
        );

        return {
            bestTeamMatchday,
            bestPlayerMatchday: await this.playerRecord(bestPlayer, cards, context),
            bestCaptainMatchday: await this.playerRecord(bestCaptain, cards, context),
            mostPicked
        };
    }

    private async playerRecord(row: PlayerRecordRow | null, cards: Map<number, PlayerCardData>, context: StatsContext): Promise<PlayerRecordDTO | null> {
        if (!row) return null;
        const competitionIds = await this.publicStatsRepository.findLeagueCompetitionIds(row.leagueId);
        return {
            points: row.points,
            externalPlayerId: row.externalPlayerId,
            name: cards.get(row.externalPlayerId)?.name ?? '',
            matchday: await this.globalNumber(competitionIds, row.matchday, context.calendar)
        };
    }

    private async mostPicked(context: StatsContext): Promise<MostPickedDTO | null> {
        const [row, leagues] = await Promise.all([
            this.publicStatsRepository.findMostPicked(),
            this.publicStatsRepository.findClosedLeagues()
        ]);
        if (!row || leagues.length === 0) return null;

        const numbers = await Promise.all(leagues.map((league) =>
            this.globalNumber(league.competitionIds, league.lastClosedMatchday, context.calendar)
        ));
        const known = numbers.filter((value) => value !== null);
        const cards = await this.sportsDataRepository.findPlayerCards([row.externalPlayerId]);
        return {
            externalPlayerId: row.externalPlayerId,
            name: cards.get(row.externalPlayerId)?.name ?? '',
            matchday: known.length > 0 ? Math.max(...known) : null,
            percentage: Math.round(row.leagues / leagues.length * 100)
        };
    }

    // Number in the global calendar of the week a matchday of a league was played (null when it is not found)
    private async globalNumber(leagueCompetitionIds: number[], matchdayNumber: number, calendar: Matchday[]): Promise<number | null> {
        const leagueCalendar = await this.matchdayCalendarService.getCalendar(leagueCompetitionIds);
        const matchday = leagueCalendar.find((item) => item.number === matchdayNumber);
        if (!matchday) return null;
        const week = windowStart(matchday.locksAt);
        return calendar.find((item) => windowStart(item.locksAt) === week)?.number ?? null;
    }

    private publicPlayer(playerId: number, card: PlayerCardData | undefined, context: StatsContext): PublicPlayerDTO {
        const competitionId = context.filter ?? domesticCompetition(card?.teamCompetitionIds ?? []);
        return {
            externalPlayerId: playerId,
            name: card?.name ?? '',
            photo: card?.photo,
            positionGroup: card?.positionGroup,
            teamName: card?.teamName,
            teamLogo: card?.teamLogo,
            competitionId,
            competitionName: competitionId === null ? null : context.competitions.get(competitionId)?.name ?? null
        };
    }
}

// Points of every player who played on the matchday (players without a position can not be scored)
function scoreMatchday(stats: MatchStats[], positions: Map<number, PositionGroup>): Map<number, number> {
    const byPlayer = new Map<number, MatchStats[]>();
    for (const item of stats) {
        byPlayer.set(item.playerId, [...(byPlayer.get(item.playerId) ?? []), item]);
    }

    const points = new Map<number, number>();
    for (const [playerId, matches] of byPlayer) {
        const position = positions.get(playerId);
        if (!position) continue;
        const score = scorePlayerMatchday(position, matches.map((match) => ({stats: match, zone: null})), DEFAULT_SCORING, null, false);
        if (score.matchesPlayed > 0) points.set(playerId, score.points);
    }
    return points;
}

// Domestic league of a team (the competitions with zones); the Champions League only when it is the only one
function domesticCompetition(teamCompetitionIds: number[]): number | null {
    return teamCompetitionIds.find((id) => id in DOMESTIC_ZONES) ?? teamCompetitionIds[0] ?? null;
}

function sum(values: number[]): number {
    return values.reduce((total, value) => total + value, 0);
}
