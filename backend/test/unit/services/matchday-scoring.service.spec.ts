import { Logger } from "@nestjs/common";
import { MatchdayScoringService } from "../../../src/services/matchday-scoring.service";
import { MatchdayScoreData } from "../../../src/repositories/matchday-score.repository";
import { MultiplierTarget } from "../../../src/entities/league.entity";
import { MatchStats } from "../../../src/services/scoring/position-scoring.strategy";

jest.mock('../../../src/repositories/league.repository', () => ({LeagueRepository: class LeagueRepository {}}));
jest.mock('../../../src/repositories/team-fantasy.repository', () => ({TeamFantasyRepository: class TeamFantasyRepository {}}));
jest.mock('../../../src/repositories/player-property.repository', () => ({
    PlayerPropertyRepository: class PlayerPropertyRepository {}
}));
jest.mock('../../../src/repositories/lineup.repository', () => ({LineupRepository: class LineupRepository {}}));
jest.mock('../../../src/repositories/matchday-score.repository', () => ({
    MatchdayScoreRepository: class MatchdayScoreRepository {}
}));
jest.mock('../../../src/repositories/sports-data.repository', () => ({SportsDataRepository: class SportsDataRepository {}}));
jest.mock('../../../src/services/matchday-calendar.service', () => ({MatchdayCalendarService: class MatchdayCalendarService {}}));
jest.mock('@nestjs/config', () => ({ConfigService: class ConfigService {}}));
// @nestjs/schedule is an ES module Jest can not load; the decorator is not needed to call the method
jest.mock('@nestjs/schedule', () => ({Cron: () => () => undefined}));

const LALIGA = 119924;
const CHAMPIONS = 2486;
const at = (iso: string) => new Date(iso);

// Matchdays 1-3. Matchday 2: matches on Saturday 18:00 (id 21) and Sunday 18:00 (id 22)
const CALENDAR = [
    {number: 1, locksAt: at('2025-09-13T18:00:00Z'), endsAt: at('2025-09-14T20:00:00Z')},
    {number: 2, locksAt: at('2025-09-20T18:00:00Z'), endsAt: at('2025-09-21T20:00:00Z')},
    {number: 3, locksAt: at('2025-09-27T18:00:00Z'), endsAt: at('2025-09-28T20:00:00Z')}
];
const MATCHES_2 = [
    {externalId: 21, date: at('2025-09-20T18:00:00Z'), competitionId: LALIGA, statsSynced: true},
    {externalId: 22, date: at('2025-09-21T18:00:00Z'), competitionId: LALIGA, statsSynced: true}
];

// Only goals score: a goal of a forward is 3 points. Minutes 0 so the examples stay simple.
const SCORING = {
    leagueId: 1, minutesMaxPoints: 0, forwardGoalPoints: 3, assistPoints: 2, defenderCleanSheetPoints: 3,
    goalsConcededPenalty: 0, yellowCardPenalty: -1, redCardPenalty: -2, missedPenaltyPenalty: -1, ownGoalPenalty: -1,
    duelsWonPoints: 1, foulsCommittedPenalty: -1
};

const ANA = {id: 50, name: 'Ana FC', userId: 7, totalPoints: 0};
const LUIS = {id: 60, name: 'Luis FC', userId: 8, totalPoints: 0};

// 11 starters of Ana (PlayerProperty ids 1-11, real players 101-111, all forwards for simplicity) and 2 of Luis
const FULL_LINEUP = {
    matchday: 2, formation: '4-3-3', captainId: 1,
    players: Array.from({length: 11}, (_, index) => ({slot: `S${index + 1}`, playerPropertyId: index + 1}))
};
const INCOMPLETE_LINEUP = {
    matchday: 1, formation: '4-4-2', captainId: null,
    players: [{slot: 'FWD1', playerPropertyId: 20}, {slot: 'FWD2', playerPropertyId: 21}]
};
const PROPERTIES = [
    ...Array.from({length: 11}, (_, index) => ({id: index + 1, externalPlayerId: 101 + index})),
    {id: 20, externalPlayerId: 120}, {id: 21, externalPlayerId: 121}
];

function stats(playerId: number, matchId: number, goals: number, teamId = 900): MatchStats {
    return {
        playerId, matchId, teamId, minutesPlayed: 90, goals, assists: 0, yellowCards: 0, redCards: 0, ownGoals: 0,
        penaltiesMissed: 0, shotsOnTarget: 0, keyPasses: 0, saves: 0, successfulDribbles: 0, duelsWon: 0,
        foulsCommitted: 0, goalsConcededOnPitch: 1
    };
}

describe('MatchdayScoringService', () => {
    let service: MatchdayScoringService;
    let league: Record<string, unknown>;
    let now: Date;
    let config: {get: jest.Mock};
    let leagues: Record<string, jest.Mock>;
    let teams: Record<string, jest.Mock>;
    let players: Record<string, jest.Mock>;
    let lineups: {findEffective: jest.Mock};
    let scores: {createMany: jest.Mock};
    let sportsData: Record<string, jest.Mock>;
    let lockedLeague: Record<string, unknown> | null;

    beforeEach(() => {
        league = {
            id: 1, pointReward: 100_000, captainEnabled: true, multipliersEnabled: false, firstMatchday: 1,
            lastClosedMatchday: 1, scoring: SCORING, competitions: [{competitionId: LALIGA}]
        };
        lockedLeague = {...league};
        now = at('2025-09-22T10:00:00Z');       // Matchday 2 ended (Sunday 20:00), matchday 3 not started
        config = {get: jest.fn().mockReturnValue(undefined)};
        leagues = {
            findAllWithSettings: jest.fn().mockImplementation(() => Promise.resolve([league])),
            findByIdForUpdate: jest.fn().mockImplementation(() => Promise.resolve(lockedLeague)),
            setLastClosedMatchday: jest.fn().mockResolvedValue(undefined)
        };
        teams = {
            findByLeague: jest.fn().mockResolvedValue([ANA, LUIS]),
            addMatchdayResult: jest.fn().mockResolvedValue(undefined)
        };
        players = {
            findByIds: jest.fn().mockImplementation((ids: number[]) =>
                Promise.resolve(PROPERTIES.filter((property) => ids.includes(property.id)))),
            findIdsByLeague: jest.fn().mockResolvedValue(PROPERTIES),
            addPoints: jest.fn().mockResolvedValue(undefined)
        };
        lineups = {
            findEffective: jest.fn().mockImplementation((teamId: number) =>
                Promise.resolve(teamId === ANA.id ? FULL_LINEUP : INCOMPLETE_LINEUP))
        };
        scores = {createMany: jest.fn().mockResolvedValue(undefined)};
        sportsData = {
            findMatchesBetween: jest.fn().mockImplementation((_ids: number[], from: Date) =>
                Promise.resolve(from.getTime() === CALENDAR[1].locksAt.getTime() ? MATCHES_2 : [])),
            findPositionGroups: jest.fn().mockImplementation((ids: number[]) =>
                Promise.resolve(new Map(ids.map((id) => [id, 'FWD'])))),
            // Player 101 (Ana's captain) scores 1 goal in each match; 102 scores 2 in match 21; Luis's 120 scores 1
            findPlayerMatchStats: jest.fn().mockImplementation((matchIds: number[], playerIds?: number[]) =>
                Promise.resolve([stats(101, 21, 1), stats(101, 22, 1), stats(102, 21, 2), stats(120, 22, 1)]
                    .filter((item) => matchIds.includes(item.matchId) && (!playerIds || playerIds.includes(item.playerId))))),
            findTableBefore: jest.fn().mockResolvedValue(null)
        };
        const calendar = {getCalendar: jest.fn().mockResolvedValue(CALENDAR), now: jest.fn().mockImplementation(() => now)};
        const dataSource = {transaction: jest.fn().mockImplementation((work: (m: object) => unknown) => work({}))};

        service = new MatchdayScoringService(
            dataSource as never, config as never, leagues as never, teams as never, players as never, lineups as never,
            scores as never, sportsData as never, calendar as never
        );
    });

    describe('liveResults', () => {
        it('only counts the matches finished on the simulated clock', async () => {
            // Saturday 21:00: match 21 finished (18:00 + 2 h), match 22 (Sunday) not played yet.
            // Expected: Ana = captain 101 (1 goal = 3 x 1.5 -> 5) + 102 (2 goals = 6) = 11; Luis incomplete = 0.
            now = at('2025-09-20T21:00:00Z');
            const results = await service.liveResults(league as never, [ANA, LUIS] as never, CALENDAR[1], CALENDAR);

            expect((sportsData.findPlayerMatchStats.mock.calls[0] as [number[]])[0]).toEqual([21]);
            expect(results[0]).toMatchObject({teamId: 50, complete: true, points: 11});
            expect(results[0].starters[0]).toMatchObject({playerPropertyId: 1, basePoints: 3, points: 5, captain: true});
            expect(results[1]).toMatchObject({teamId: 60, complete: false, points: 0});
        });

        it('a match without its stats loaded does not count yet', async () => {
            // Both matches finished, but match 22 has no stats.
            // Expected: only match 21 is read.
            sportsData.findMatchesBetween.mockResolvedValue([MATCHES_2[0], {...MATCHES_2[1], statsSynced: false}]);
            await service.liveResults(league as never, [ANA] as never, CALENDAR[1], CALENDAR);

            expect((sportsData.findPlayerMatchStats.mock.calls[0] as [number[]])[0]).toEqual([21]);
        });

        it('the captain of a lineup saved for an earlier matchday is not carried over', async () => {
            // Ana's lineup was saved for matchday 1 with captain 1, and is still her lineup on matchday 2.
            // Expected: player 1 averages (3 + 3) / 2 = 3 without the x1.5.
            lineups.findEffective.mockResolvedValue({...FULL_LINEUP, matchday: 1});
            const [ana] = await service.liveResults(league as never, [ANA] as never, CALENDAR[1], CALENDAR);

            expect(ana.starters[0]).toMatchObject({points: 3, captain: false});
        });

        it('there is no captain when the league has it disabled', async () => {
            // Expected: player 1 scores 3, not 5.
            league.captainEnabled = false;
            const [ana] = await service.liveResults(league as never, [ANA] as never, CALENDAR[1], CALENDAR);

            expect(ana.starters[0]).toMatchObject({points: 3, captain: false});
        });

        it('teams without a lineup for the matchday have no result', async () => {
            // Luis joined after matchday 2 locked.
            // Expected: only Ana's result.
            lineups.findEffective.mockImplementation((teamId: number) =>
                Promise.resolve(teamId === ANA.id ? FULL_LINEUP : null));
            const results = await service.liveResults(league as never, [ANA, LUIS] as never, CALENDAR[1], CALENDAR);

            expect(results.map((result) => result.teamId)).toEqual([50]);
        });

        it('applies the relegation multiplier on a final matchday with the table before it started', async () => {
            // Multipliers x2 in relegation on the last 2 matchdays (2 and 3). Player 102's team (900) is 19th of 20.
            // Expected: 102 scores 6 x 2 = 12, zone RELEGATION; the table is read before matchday 2 locked.
            Object.assign(league, {
                multipliersEnabled: true, multiplierFinalMatchdays: 2, multiplierFactor: 2,
                multiplierTarget: MultiplierTarget.RELEGATION
            });
            sportsData.findTableBefore.mockResolvedValue({positions: new Map([[900, 19]]), size: 20});
            const [ana] = await service.liveResults(league as never, [ANA] as never, CALENDAR[1], CALENDAR);

            expect(sportsData.findTableBefore).toHaveBeenCalledWith(LALIGA, CALENDAR[1].locksAt);
            expect(ana.starters[1]).toMatchObject({basePoints: 6, points: 12, zone: 'RELEGATION'});
        });

        it('the multipliers do not apply to Champions League matches', async () => {
            // Same final matchday, but the matches are of the Champions League.
            // Expected: no table is read and 102 keeps 6 points.
            Object.assign(league, {
                multipliersEnabled: true, multiplierFinalMatchdays: 2, multiplierFactor: 2,
                multiplierTarget: MultiplierTarget.BOTH
            });
            sportsData.findMatchesBetween.mockResolvedValue(MATCHES_2.map((match) => ({...match, competitionId: CHAMPIONS})));
            const [ana] = await service.liveResults(league as never, [ANA] as never, CALENDAR[1], CALENDAR);

            expect(sportsData.findTableBefore).not.toHaveBeenCalled();
            expect(ana.starters[1]).toMatchObject({points: 6, zone: null});
        });

        it('no multipliers outside the final matchdays', async () => {
            // Final matchdays: only the last one (3). Expected: no table is read on matchday 2.
            Object.assign(league, {
                multipliersEnabled: true, multiplierFinalMatchdays: 1, multiplierFactor: 2,
                multiplierTarget: MultiplierTarget.BOTH
            });
            await service.liveResults(league as never, [ANA] as never, CALENDAR[1], CALENDAR);

            expect(sportsData.findTableBefore).not.toHaveBeenCalled();
        });
    });

    describe('livePoints', () => {
        it('adds the provisional points of the started matchdays that are not closed', async () => {
            // Matchday 1 closed; matchday 2 started (Saturday 21:00, match 21 finished).
            // Expected: Ana 11 (see liveResults), Luis 0.
            now = at('2025-09-20T21:00:00Z');
            const points = await service.livePoints(league as never, [ANA, LUIS] as never);

            expect(points).toEqual(new Map([[50, 11], [60, 0]]));
        });

        it('is 0 when no matchday is being played', async () => {
            // Matchday 2 closed and matchday 3 not started. Expected: 0 for both and no lineup read.
            league.lastClosedMatchday = 2;
            const points = await service.livePoints(league as never, [ANA, LUIS] as never);

            expect(points).toEqual(new Map([[50, 0], [60, 0]]));
            expect(lineups.findEffective).not.toHaveBeenCalled();
        });
    });

    describe('closePending', () => {
        it('closes the finished matchday: saves the results and adds points, money and player points', async () => {
            // Matchday 2 ended. Ana: 101 captain (3 + 3) / 2 x 1.5 = 4.5 -> 5, 102 = 6 / 1 = 6 -> 11 points,
            // 1,100,000 EUR. Luis: incomplete -> 0 points, 0 EUR, his starters still saved.
            // Expected: closed 1/2 and matchday 3 not (it has not ended).
            const report = await service.closePending();

            expect(report).toEqual({closed: [{leagueId: 1, matchday: 2}], waiting: []});
            const [rows] = scores.createMany.mock.calls[0] as [MatchdayScoreData[]];
            expect(rows).toHaveLength(2);
            expect(rows[0]).toMatchObject({teamFantasyId: 50, matchday: 2, points: 11, complete: true, reward: 1_100_000, formation: '4-3-3'});
            expect(rows[0].players[0]).toMatchObject({slot: 'S1', playerPropertyId: 1, basePoints: 3, points: 5, captain: true, matchesPlayed: 2});
            expect(rows[1]).toMatchObject({teamFantasyId: 60, points: 0, complete: false, reward: 0});
            expect(rows[1].players[0]).toMatchObject({playerPropertyId: 20, points: 3});
            expect(teams.addMatchdayResult).toHaveBeenCalledWith(50, 11, 1_100_000, {});
            expect(teams.addMatchdayResult).toHaveBeenCalledWith(60, 0, 0, {});
            expect(leagues.setLastClosedMatchday).toHaveBeenCalledWith(1, 2, {});
        });

        it('the players of the league get their own points, without captain', async () => {
            // Expected: 101 -> 3 (not 5), 102 -> 6, 120 -> 3, by PlayerProperty id.
            await service.closePending();

            expect(players.addPoints).toHaveBeenCalledWith(new Map([[1, 3], [2, 6], [20, 3]]), {});
        });

        it('negative points are subtracted but the money is never negative', async () => {
            // Every starter of Ana gets a red card (-2 each, captain -3): -2 x 10 - 3 = -23.
            // Expected: -23 points and 0 EUR.
            sportsData.findPlayerMatchStats.mockResolvedValue(
                Array.from({length: 11}, (_, index) => ({...stats(101 + index, 21, 0), redCards: 1}))
            );
            await service.closePending();

            expect(teams.addMatchdayResult).toHaveBeenCalledWith(50, -23, 0, {});
        });

        it('waits while a match of the matchday has no stats', async () => {
            // Match 22 has no stats yet. Expected: nothing saved and matchday 2 reported as waiting.
            sportsData.findMatchesBetween.mockResolvedValue([MATCHES_2[0], {...MATCHES_2[1], statsSynced: false}]);
            const report = await service.closePending();

            expect(report).toEqual({closed: [], waiting: [{leagueId: 1, matchday: 2, matchesWithoutStats: 1}]});
            expect(scores.createMany).not.toHaveBeenCalled();
        });

        it('closes several finished matchdays in order', async () => {
            // Nothing closed yet and both matchdays 1 and 2 ended. Expected: 1 and then 2.
            league.lastClosedMatchday = null;
            lockedLeague = {...league};
            leagues.findByIdForUpdate.mockImplementation(() => Promise.resolve({...league}));
            const report = await service.closePending();

            expect(report.closed).toEqual([{leagueId: 1, matchday: 1}, {leagueId: 1, matchday: 2}]);
        });

        it('starts at the first matchday of the league', async () => {
            // League created during matchday 2 (firstMatchday 3) and matchday 3 has not ended.
            // Expected: nothing to close (matchdays 1 and 2 are not of this league).
            Object.assign(league, {lastClosedMatchday: null, firstMatchday: 3});
            const report = await service.closePending();

            expect(report).toEqual({closed: [], waiting: []});
        });

        it('does not close twice a matchday another run closed first', async () => {
            // When the lock is taken, the row says matchday 2 is already closed.
            // Expected: nothing saved and nothing reported.
            lockedLeague = {...league, lastClosedMatchday: 2};
            const report = await service.closePending();

            expect(report.closed).toEqual([]);
            expect(scores.createMany).not.toHaveBeenCalled();
        });

        it('only the requested league', async () => {
            // Expected: league 99 does not exist, so nothing is closed.
            expect(await service.closePending(99)).toEqual({closed: [], waiting: []});
        });
    });

    describe('closeFinishedMatchdays (periodic task)', () => {
        it('does nothing when MATCHDAY_CLOSING_ENABLED is false', async () => {
            // Expected: null and no league read.
            config.get.mockReturnValue('false');
            expect(await service.closeFinishedMatchdays()).toBeNull();
            expect(leagues.findAllWithSettings).not.toHaveBeenCalled();
        });

        it('returns the report', async () => {
            // Expected: matchday 2 closed.
            expect(await service.closeFinishedMatchdays()).toEqual({closed: [{leagueId: 1, matchday: 2}], waiting: []});
        });

        it('an error does not stop the application', async () => {
            // Expected: null, the next run will try again.
            leagues.findAllWithSettings.mockRejectedValue(new Error('db down'));
            const logError = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
            expect(await service.closeFinishedMatchdays()).toBeNull();
            expect(logError).toHaveBeenCalled();
        });
    });
});

