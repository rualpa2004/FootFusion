import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { TeamFantasy } from "../entities/team-fantasy.entity";
import { MatchdayScore } from "../entities/matchday-score.entity";
import { MatchdayScoreRepository } from "../repositories/matchday-score.repository";
import { PlayerPropertyRepository } from "../repositories/player-property.repository";
import { SportsDataRepository } from "../repositories/sports-data.repository";
import { LeagueAccessService } from "./league-access.service";
import { MatchdayCalendarService } from "./matchday-calendar.service";
import { MatchdayScoringService, TeamMatchdayResult } from "./matchday-scoring.service";
import { availableMatchdays, findNext } from "./matchday-rules";
import { LineupMapper } from "../mappers/lineup.mapper";
import { MatchdayScoresDTO, StarterScoreDTO, TeamMatchdayScoreDTO } from "../dtos/matchday/matchday-scores.dto";

// Result of a team, saved or provisional, before adding the card data of its starters
interface TeamResultView extends TeamMatchdayResult {
    reward: number | null;
}

// Points of the teams of a league on a matchday (HU37, HU59), for the matchday selector of the frontend
@Injectable()
export class MatchdayResultsService {
    constructor(
        private readonly leagueAccessService: LeagueAccessService,
        private readonly matchdayScoringService: MatchdayScoringService,
        private readonly matchdayScoreRepository: MatchdayScoreRepository,
        private readonly playerPropertyRepository: PlayerPropertyRepository,
        private readonly sportsDataRepository: SportsDataRepository,
        private readonly matchdayCalendarService: MatchdayCalendarService
    ) {}

    // A closed matchday gives its saved points; one that started and is not closed yet, the provisional ones; one that
    // has not started, no teams. By default, the last matchday that started.
    async getMatchday(firebaseUid: string, leagueId: number, matchdayNumber?: number): Promise<MatchdayScoresDTO> {
        const {league, teams} = await this.leagueAccessService.findMembership(firebaseUid, leagueId);
        const calendar = await this.matchdayScoringService.calendarOf(league);
        const now = this.matchdayCalendarService.now();
        const matchdays = availableMatchdays(calendar, league.firstMatchday ?? 1, findNext(calendar, now));
        if (matchdays.length === 0) {
            throw new NotFoundException("The league has no matchdays");
        }

        const started = matchdays.filter((item) => item.locksAt.getTime() <= now.getTime());
        const matchday = matchdayNumber === undefined
            ? started.at(-1) ?? matchdays[0]
            : matchdays.find((item) => item.number === matchdayNumber);
        if (!matchday) {
            throw new BadRequestException("Matchday not available in this league");
        }

        const final = matchday.number <= this.matchdayScoringService.lastClosedOf(league);
        let results: TeamResultView[] = [];
        if (final) {
            results = (await this.matchdayScoreRepository.findByLeagueAndMatchday(league.id, matchday.number))
                .map((score) => savedResult(score));
            await this.addExternalIds(results);
        } else if (matchday.locksAt.getTime() <= now.getTime()) {
            results = (await this.matchdayScoringService.liveResults(league, teams, matchday, calendar))
                .map((result) => ({...result, reward: null}));
        }

        return {
            matchday: LineupMapper.toMatchdayDTO(matchday, now),
            final,
            teams: await this.toTeamDTOs(results, teams),
            matchdays: matchdays.map((item) => LineupMapper.toMatchdayDTO(item, now))
        };
    }

    // The saved rows only keep the PlayerProperty id
    private async addExternalIds(results: TeamResultView[]): Promise<void> {
        const ids = results.flatMap((result) => result.starters.map((starter) => starter.playerPropertyId));
        const properties = await this.playerPropertyRepository.findByIds(ids);
        const externalById = new Map(properties.map((property) => [property.id, property.externalPlayerId]));
        for (const starter of results.flatMap((result) => result.starters)) {
            starter.externalPlayerId = externalById.get(starter.playerPropertyId) ?? 0;
        }
    }

    // Ordered by points; with the same points, like the league ranking
    private async toTeamDTOs(results: TeamResultView[], teams: TeamFantasy[]): Promise<TeamMatchdayScoreDTO[]> {
        const cards = await this.sportsDataRepository.findPlayerCards(
            results.flatMap((result) => result.starters.map((starter) => starter.externalPlayerId))
        );
        const teamsById = new Map(teams.map((team) => [team.id, team]));
        const rankingOrder = new Map(teams.map((team, index) => [team.id, index]));

        return results
            .filter((result) => teamsById.has(result.teamId))
            .sort((a, b) => b.points - a.points || rankingOrder.get(a.teamId)! - rankingOrder.get(b.teamId)!)
            .map((result) => {
                const team = teamsById.get(result.teamId)!;
                return {
                    teamId: team.id,
                    teamName: team.name,
                    userId: team.userId,
                    userName: team.user?.name,
                    formation: result.formation,
                    complete: result.complete,
                    points: result.points,
                    reward: result.reward,
                    starters: [...result.starters]
                        .sort((a, b) => slotOrder(a.slot) - slotOrder(b.slot))
                        .map((starter) => new StarterScoreDTO(starter, cards.get(starter.externalPlayerId)))
                };
            });
    }
}

function savedResult(score: MatchdayScore): TeamResultView {
    return {
        teamId: score.teamFantasyId,
        formation: score.formation,
        complete: score.complete,
        points: score.points,
        reward: score.reward,
        starters: (score.players ?? []).map((player) => ({
            slot: player.slot,
            playerPropertyId: player.playerPropertyId,
            externalPlayerId: 0,
            basePoints: player.basePoints,
            points: player.points,
            matchesPlayed: player.matchesPlayed,
            captain: player.captain,
            zone: player.zone ?? null
        }))
    };
}

// To keep the order at every group of the lineup (DEF1 -> 1 * 100 + 1 = 101, GK -> 0 * 100 + 0 = 0, etc)
const SLOT_GROUPS = ['GK', 'DEF', 'MID', 'FWD'];
function slotOrder(slot: string): number {
    const group = SLOT_GROUPS.findIndex((item) => slot.startsWith(item));
    return group * 100 + Number(slot.slice(SLOT_GROUPS[group].length) || 0);
}
