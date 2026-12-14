import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Cron } from "@nestjs/schedule";
import { DataSource } from "typeorm";
import { League } from "../entities/league.entity";
import { TeamFantasy } from "../entities/team-fantasy.entity";
import { Lineup } from "../entities/lineup.entity";
import { ScoreZone } from "../entities/matchday-player-score.entity";
import { LeagueRepository } from "../repositories/league.repository";
import { TeamFantasyRepository } from "../repositories/team-fantasy.repository";
import { PlayerPropertyRepository } from "../repositories/player-property.repository";
import { LineupRepository } from "../repositories/lineup.repository";
import { MatchdayScoreData, MatchdayScoreRepository } from "../repositories/matchday-score.repository";
import { MatchData, SportsDataRepository, TablePositions } from "../repositories/sports-data.repository";
import { MatchdayCalendarService } from "./matchday-calendar.service";
import { Matchday } from "./matchday-rules";
import { MatchStats } from "./scoring/position-scoring.strategy";
import {
    isFinalMatchday, matchdayReward, PlayedMatch, scorePlayerMatchday, Zone, ZoneMultipliers, zoneOf
} from "./scoring/player-scoring";
import { DEFAULT_FORMATION, LINEUP_SIZE } from "../config/league.constants";
import { MATCH_DURATION_MS } from "../config/matchday.constants";
import { DOMESTIC_ZONES, MATCHDAY_CLOSING_CRON } from "../config/scoring.constants";
import { LeagueScoringMapper } from "../mappers/league-scoring.mapper";

// Points of a starter of a team on a matchday
export interface StarterScore {
    slot: string;
    playerPropertyId: number;
    externalPlayerId: number;
    basePoints: number;
    points: number;
    matchesPlayed: number;
    captain: boolean;
    zone: Zone | null;
}

// Result of a team on a matchday. Teams without a lineup for it (they joined later) have none.
export interface TeamMatchdayResult {
    teamId: number;
    formation: string;
    complete: boolean;
    points: number;
    starters: StarterScore[];
}

export interface ClosingReport {
    closed: {leagueId: number; matchday: number}[];
    // Finished matchdays that can not close yet because the ETL has not loaded the stats of some match
    waiting: {leagueId: number; matchday: number; matchesWithoutStats: number}[];
}

@Injectable()
export class MatchdayScoringService {
    private readonly logger = new Logger(MatchdayScoringService.name);

    constructor(
        private readonly dataSource: DataSource,
        private readonly configService: ConfigService,
        private readonly leagueRepository: LeagueRepository,
        private readonly teamFantasyRepository: TeamFantasyRepository,
        private readonly playerPropertyRepository: PlayerPropertyRepository,
        private readonly lineupRepository: LineupRepository,
        private readonly matchdayScoreRepository: MatchdayScoreRepository,
        private readonly sportsDataRepository: SportsDataRepository,
        private readonly matchdayCalendarService: MatchdayCalendarService
    ) {}

    // Calendar of the league's competitions
    async calendarOf(league: League): Promise<Matchday[]> {
        return this.matchdayCalendarService.getCalendar(league.competitions.map((item) => item.competitionId));
    }

    // Last matchday whose points are final (the one before the first matchday of the league when none closed yet)
    lastClosedOf(league: League): number {
        return league.lastClosedMatchday ?? (league.firstMatchday ?? 1) - 1;
    }

    // Provisional points of the teams on a matchday that started and is not closed: only the matches already finished
    // on the simulated clock (kick-off + MATCH_DURATION_MS) and with their stats loaded count.
    async liveResults(league: League, teams: TeamFantasy[], matchday: Matchday, calendar: Matchday[]): Promise<TeamMatchdayResult[]> {
        const now = this.matchdayCalendarService.now().getTime();
        const matches = (await this.matchesOf(league, matchday))
            .filter((match) => match.statsSynced && match.date.getTime() + MATCH_DURATION_MS <= now);
        return this.scoreTeams(league, teams, matchday, calendar, matches);
    }

    // Provisional points of every team in the matchdays that started and are not closed yet (teamId -> points)
    async livePoints(league: League, teams: TeamFantasy[]): Promise<Map<number, number>> {
        const calendar = await this.calendarOf(league);
        const now = this.matchdayCalendarService.now().getTime();
        const open = calendar.filter((matchday) =>
            matchday.number > this.lastClosedOf(league) && matchday.locksAt.getTime() <= now
        );

        const points = new Map(teams.map((team) => [team.id, 0]));
        for (const matchday of open) {
            for (const result of await this.liveResults(league, teams, matchday, calendar)) {
                points.set(result.teamId, (points.get(result.teamId) ?? 0) + result.points);
            }
        }
        return points;
    }

    @Cron(MATCHDAY_CLOSING_CRON)
    async closeFinishedMatchdays(): Promise<ClosingReport | null> {
        if (this.configService.get<string>('MATCHDAY_CLOSING_ENABLED') === 'false') {
            return null;
        }
        try {
            const report = await this.closePending();
            if (report.closed.length > 0) {
                const closed = report.closed.map((item) => `${item.leagueId}/${item.matchday}`).join(', ');
                this.logger.log(`Matchdays closed: ${closed}`);
            }
            return report;
        } catch (error) {
            // A failed run does not stop the application: the next run will try again
            this.logger.error('Matchday closing failed', error instanceof Error ? error.stack : error);
            return null;
        }
    }

    // Closes, in order, every finished matchday of the leagues (or of one league) whose stats are loaded
    async closePending(leagueId?: number): Promise<ClosingReport> {
        const leagues = (await this.leagueRepository.findAllWithSettings())
            .filter((league) => leagueId === undefined || league.id === leagueId);
        const report: ClosingReport = {closed: [], waiting: []};
        for (const league of leagues) {
            await this.closeLeagueMatchdays(league, report);
        }
        return report;
    }

    private async closeLeagueMatchdays(league: League, report: ClosingReport): Promise<void> {
        const calendar = await this.calendarOf(league);
        const now = this.matchdayCalendarService.now().getTime();
        const teams = await this.teamFantasyRepository.findByLeague(league.id);

        for (let number = this.lastClosedOf(league) + 1; ; number++) {
            const matchday = calendar.find((item) => item.number === number);
            if (!matchday || matchday.endsAt.getTime() > now) return;

            const matches = await this.matchesOf(league, matchday);
            const withoutStats = matches.filter((match) => !match.statsSynced).length;
            if (withoutStats > 0) {
                report.waiting.push({leagueId: league.id, matchday: number, matchesWithoutStats: withoutStats});
                return;
            }

            if (!await this.closeMatchday(league, teams, matchday, calendar, matches)) return;
            report.closed.push({leagueId: league.id, matchday: number});
        }
    }

    // Saves the results of the matchday and adds the points and the money. False when another run closed it first.
    private async closeMatchday(
        league: League, teams: TeamFantasy[], matchday: Matchday, calendar: Matchday[], matches: MatchData[]
    ): Promise<boolean> {
        const results = await this.scoreTeams(league, teams, matchday, calendar, matches);
        const playerPoints = await this.leaguePlayersPoints(league, matches);

        return this.dataSource.transaction(async (manager) => {
            // The lock and the check again make two runs at the same time close it only once
            const locked = await this.leagueRepository.findByIdForUpdate(league.id, manager);
            if (!locked || this.lastClosedOf(locked) >= matchday.number) return false;

            const rows: MatchdayScoreData[] = results.map((result) => ({
                teamFantasyId: result.teamId,
                matchday: matchday.number,
                points: result.points,
                complete: result.complete,
                reward: matchdayReward(result.points, league.pointReward),
                formation: result.formation,
                players: result.starters.map((starter) => ({
                    slot: starter.slot,
                    playerPropertyId: starter.playerPropertyId,
                    basePoints: starter.basePoints,
                    points: starter.points,
                    matchesPlayed: starter.matchesPlayed,
                    captain: starter.captain,
                    zone: starter.zone as ScoreZone | null
                }))
            }));
            await this.matchdayScoreRepository.createMany(rows, manager);
            for (const row of rows) {
                await this.teamFantasyRepository.addMatchdayResult(row.teamFantasyId, row.points, row.reward, manager);
            }
            await this.playerPropertyRepository.addPoints(playerPoints, manager);
            await this.leagueRepository.setLastClosedMatchday(league.id, matchday.number, manager);
            league.lastClosedMatchday = matchday.number;
            return true;
        });
    }

    // Matches of the league's competitions in the matchday
    private matchesOf(league: League, matchday: Matchday): Promise<MatchData[]> {
        return this.sportsDataRepository.findMatchesBetween(
            league.competitions.map((item) => item.competitionId), matchday.locksAt, matchday.endsAt
        );
    }

    // Points of each team with the lineup it had when the matchday locked (the last one saved for it or before it)
    private async scoreTeams(
        league: League, teams: TeamFantasy[], matchday: Matchday, calendar: Matchday[], matches: MatchData[]
    ): Promise<TeamMatchdayResult[]> {
        const settings = LeagueScoringMapper.toDTO(league.scoring);
        const lineups = await Promise.all(teams.map((team) => this.lineupRepository.findEffective(team.id, matchday.number)));
        const starterIds = lineups.flatMap((lineup) => lineup?.players.map((player) => player.playerPropertyId) ?? []);

        const properties = await this.playerPropertyRepository.findByIds(starterIds);
        const externalById = new Map(properties.map((property) => [property.id, property.externalPlayerId]));
        const externalIds = [...new Set(externalById.values())];
        const [positions, stats, zoneOfStats] = await Promise.all([
            this.sportsDataRepository.findPositionGroups(externalIds),
            this.sportsDataRepository.findPlayerMatchStats(matches.map((match) => match.externalId), externalIds),
            this.zoneResolver(league, matchday, calendar, matches)
        ]);
        const statsByPlayer = groupByPlayer(stats);
        const multipliers = this.multipliersOf(league, matchday, calendar);

        const results: TeamMatchdayResult[] = [];
        teams.forEach((team, index) => {
            const lineup = lineups[index];
            if (!lineup) return;
            const starters = lineup.players.map((player) => {
                const externalPlayerId = externalById.get(player.playerPropertyId) ?? 0;
                const position = positions.get(externalPlayerId);
                const captain = isCaptain(lineup, matchday, league, player.playerPropertyId);
                const played = (statsByPlayer.get(externalPlayerId) ?? [])
                    .map((item): PlayedMatch => ({stats: item, zone: zoneOfStats(item)}));
                const score = position && settings
                    ? scorePlayerMatchday(position, played, settings, multipliers, captain)
                    : {basePoints: 0, points: 0, matchesPlayed: 0, zone: null, captain};
                return {slot: player.slot, playerPropertyId: player.playerPropertyId, externalPlayerId, ...score};
            });

            const complete = lineup.players.length === LINEUP_SIZE;
            const points = complete ? starters.reduce((sum, starter) => sum + starter.points, 0) : 0;
            results.push({teamId: team.id, formation: lineup.formation ?? DEFAULT_FORMATION, complete, points, starters});
        });
        return results;
    }

    // Points of the matchday of every player of the league who played (PlayerProperty id -> points), without the captain nor the final matchdays multipliers
    private async leaguePlayersPoints(league: League, matches: MatchData[]): Promise<Map<number, number>> {
        const settings = LeagueScoringMapper.toDTO(league.scoring);
        const stats = await this.sportsDataRepository.findPlayerMatchStats(matches.map((match) => match.externalId));
        if (!settings || stats.length === 0) return new Map();

        const statsByPlayer = groupByPlayer(stats);
        const properties = (await this.playerPropertyRepository.findIdsByLeague(league.id))
            .filter((property) => statsByPlayer.has(property.externalPlayerId));
        const positions = await this.sportsDataRepository.findPositionGroups(
            properties.map((property) => property.externalPlayerId)
        );

        const points = new Map<number, number>();
        for (const property of properties) {
            const position = positions.get(property.externalPlayerId);
            if (!position) continue;
            const played = statsByPlayer.get(property.externalPlayerId)!.map((item) => ({stats: item, zone: null}));
            points.set(property.id, scorePlayerMatchday(position, played, settings, null, false).basePoints);
        }
        return points;
    }

    // Multipliers of the matchday: only when the league has them and it is one of its final matchdays
    private multipliersOf(league: League, matchday: Matchday, calendar: Matchday[]): ZoneMultipliers | null {
        const last = calendar.at(-1)?.number;
        if (!league.multipliersEnabled || !league.multiplierFactor || !league.multiplierTarget
            || !league.multiplierFinalMatchdays || last === undefined) {
            return null;
        }
        if (!isFinalMatchday(matchday.number, last, league.multiplierFinalMatchdays)) return null;
        return {factor: league.multiplierFactor, target: league.multiplierTarget};
    }

    // Function that gives the zone of the player's team in the table of the domestic league of a match, before the
    // matchday started. Champions League matches never have a zone. The tables are only read on final matchdays.
    private async zoneResolver(
        league: League, matchday: Matchday, calendar: Matchday[], matches: MatchData[]
    ): Promise<(stats: MatchStats) => Zone | null> {
        if (!this.multipliersOf(league, matchday, calendar)) return () => null;

        const competitionByMatch = new Map(matches.map((match) => [match.externalId, match.competitionId]));
        const domestic = [...new Set(matches.map((match) => match.competitionId))]
            .filter((competitionId) => DOMESTIC_ZONES[competitionId]);
        const tables = new Map<number, TablePositions | null>(await Promise.all(domestic.map(async (competitionId) =>
            [competitionId, await this.sportsDataRepository.findTableBefore(competitionId, matchday.locksAt)] as const
        )));

        return (stats) => {
            const competitionId = competitionByMatch.get(stats.matchId);
            const table = competitionId === undefined ? null : tables.get(competitionId);
            const position = table && stats.teamId !== null ? table.positions.get(stats.teamId) : undefined;
            return table && position !== undefined ? zoneOf(competitionId!, position, table.size) : null;
        };
    }
}

function groupByPlayer(stats: MatchStats[]): Map<number, MatchStats[]> {
    const byPlayer = new Map<number, MatchStats[]>();
    for (const item of stats) {
        byPlayer.set(item.playerId, [...(byPlayer.get(item.playerId) ?? []), item]);
    }
    return byPlayer;
}

function isCaptain(lineup: Lineup, matchday: Matchday, league: League, playerPropertyId: number): boolean {
    return league.captainEnabled && lineup.matchday === matchday.number && lineup.captainId === playerPropertyId;
}
