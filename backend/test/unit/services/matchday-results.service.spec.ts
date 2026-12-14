import { BadRequestException, NotFoundException } from "@nestjs/common";
import { MatchdayResultsService } from "../../../src/services/matchday-results.service";

jest.mock('../../../src/repositories/matchday-score.repository', () => ({
    MatchdayScoreRepository: class MatchdayScoreRepository {}
}));
jest.mock('../../../src/repositories/player-property.repository', () => ({
    PlayerPropertyRepository: class PlayerPropertyRepository {}
}));
jest.mock('../../../src/repositories/sports-data.repository', () => ({SportsDataRepository: class SportsDataRepository {}}));
jest.mock('../../../src/services/league-access.service', () => ({LeagueAccessService: class LeagueAccessService {}}));
jest.mock('../../../src/services/matchday-scoring.service', () => ({MatchdayScoringService: class MatchdayScoringService {}}));
jest.mock('../../../src/services/matchday-calendar.service', () => ({MatchdayCalendarService: class MatchdayCalendarService {}}));

const at = (iso: string) => new Date(iso);
const CALENDAR = [1, 2, 3, 4].map((number) => ({
    number,
    locksAt: at(`2025-09-${String(number * 7).padStart(2, '0')}T18:00:00Z`),
    endsAt: at(`2025-09-${String(number * 7 + 1).padStart(2, '0')}T20:00:00Z`)
}));
// During matchday 3: 1 and 2 ended (only 1 closed), 4 is the next one
const NOW = at('2025-09-21T19:00:00Z');

const ANA = {id: 50, name: 'Ana FC', userId: 7, user: {name: 'Ana'}};
const LUIS = {id: 60, name: 'Luis FC', userId: 8, user: {name: 'Luis'}};

const starter = (slot: string, playerPropertyId: number, points: number) => ({
    slot, playerPropertyId, externalPlayerId: playerPropertyId + 100, basePoints: points, points, matchesPlayed: 1,
    captain: false, zone: null
});

describe('MatchdayResultsService', () => {
    let service: MatchdayResultsService;
    let league: {id: number; firstMatchday: number};
    let scoring: Record<string, jest.Mock>;
    let scores: {findByLeagueAndMatchday: jest.Mock};

    beforeEach(() => {
        league = {id: 1, firstMatchday: 1};
        const access = {findMembership: jest.fn().mockImplementation(() => Promise.resolve({league, teams: [ANA, LUIS]}))};
        scoring = {
            calendarOf: jest.fn().mockResolvedValue(CALENDAR),
            lastClosedOf: jest.fn().mockReturnValue(1),
            liveResults: jest.fn().mockResolvedValue([
                {teamId: 50, formation: '4-4-2', complete: true, points: 4, starters: [starter('FWD1', 1, 4), starter('GK1', 2, 0)]},
                {teamId: 60, formation: '4-3-3', complete: true, points: 9, starters: [starter('MID1', 3, 9)]}
            ])
        };
        scores = {
            findByLeagueAndMatchday: jest.fn().mockResolvedValue([{
                teamFantasyId: 50, formation: '4-4-2', complete: false, points: 0, reward: 0,
                players: [{slot: 'GK1', playerPropertyId: 2, basePoints: 2, points: 2, matchesPlayed: 1, captain: false, zone: 'RELEGATION'}]
            }])
        };
        const players = {findByIds: jest.fn().mockResolvedValue([{id: 2, externalPlayerId: 102}])};
        const sportsData = {
            findPlayerCards: jest.fn().mockResolvedValue(new Map([[102, {externalPlayerId: 102, name: 'Sivera', positionGroup: 'GK'}]]))
        };
        const calendar = {now: jest.fn().mockReturnValue(NOW)};

        service = new MatchdayResultsService(
            access as never, scoring as never, scores as never, players as never, sportsData as never, calendar as never
        );
    });

    it('by default gives the last matchday that started, with provisional points ordered by points', async () => {
        // Expected: matchday 3 (LIVE), not final, Luis (9) before Ana (4), Ana's starters from GK to FWD, no money yet,
        // and the selector with matchdays 1-4.
        const result = await service.getMatchday('uid-7', 1);

        expect(result.matchday).toMatchObject({number: 3, status: 'LIVE'});
        expect(result.final).toBe(false);
        expect(result.teams.map((team) => [team.teamName, team.points, team.reward])).toEqual([['Luis FC', 9, null], ['Ana FC', 4, null]]);
        expect(result.teams[1].starters.map((item) => item.slot)).toEqual(['GK1', 'FWD1']);
        expect(result.matchdays.map((item) => [item.number, item.status])).toEqual([
            [1, 'CLOSED'], [2, 'CLOSED'], [3, 'LIVE'], [4, 'UPCOMING']
        ]);
    });

    it('a closed matchday gives the saved points, the money and the player cards', async () => {
        // Expected: final, Ana with her saved result (incomplete, 0 points, 0 EUR) and Sivera's card and zone.
        const result = await service.getMatchday('uid-7', 1, 1);

        expect(scores.findByLeagueAndMatchday).toHaveBeenCalledWith(1, 1);
        expect(scoring.liveResults).not.toHaveBeenCalled();
        expect(result.final).toBe(true);
        expect(result.teams).toHaveLength(1);
        expect(result.teams[0]).toMatchObject({teamId: 50, userName: 'Ana', complete: false, points: 0, reward: 0});
        expect(result.teams[0].starters[0]).toMatchObject({
            playerPropertyId: 2, externalPlayerId: 102, name: 'Sivera', points: 2, zone: 'RELEGATION'
        });
    });

    it('a finished matchday that is not closed yet is still provisional', async () => {
        // Matchday 2 ended but it is waiting for its stats. Expected: not final, live points.
        const result = await service.getMatchday('uid-7', 1, 2);

        expect(result.final).toBe(false);
        expect(scoring.liveResults).toHaveBeenCalledWith(league, [ANA, LUIS], CALENDAR[1], CALENDAR);
    });

    it('a matchday that has not started has no points yet', async () => {
        // Expected: matchday 4 UPCOMING and no teams.
        const result = await service.getMatchday('uid-7', 1, 4);

        expect(result.matchday.status).toBe('UPCOMING');
        expect(result.teams).toEqual([]);
        expect(scoring.liveResults).not.toHaveBeenCalled();
    });

    it('rejects a matchday the league can not show', async () => {
        // League created at matchday 2. Expected: BadRequestException for matchday 1 (before it) and 5 (after the next).
        league.firstMatchday = 2;
        await expect(service.getMatchday('uid-7', 1, 1)).rejects.toThrow(BadRequestException);
        await expect(service.getMatchday('uid-7', 1, 5)).rejects.toThrow(BadRequestException);
    });

    it('rejects a league without matchdays', async () => {
        // Expected: NotFoundException.
        scoring.calendarOf.mockResolvedValue([]);
        await expect(service.getMatchday('uid-7', 1)).rejects.toThrow(NotFoundException);
    });
});
