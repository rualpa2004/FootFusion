import { BadRequestException } from "@nestjs/common";
import { PublicStatsService } from "../../../src/services/public-stats.service";
import { scorePlayerMatchday } from "../../../src/services/scoring/player-scoring";
import { DEFAULT_SCORING } from "../../../src/config/scoring.constants";
import { PUBLIC_STATS_CACHE_TTL_MS } from "../../../src/config/public-stats.constants";

jest.mock('../../../src/repositories/sports-data.repository', () => ({SportsDataRepository: class SportsDataRepository {}}));
jest.mock('../../../src/repositories/public-stats.repository', () => ({PublicStatsRepository: class PublicStatsRepository {}}));
jest.mock('../../../src/services/matchday-calendar.service', () => ({MatchdayCalendarService: class MatchdayCalendarService {}}));
// The scoring rules have their own tests: here a player scores the goals field of the matches he played
jest.mock('../../../src/services/scoring/player-scoring', () => ({
    scorePlayerMatchday: jest.fn((_position: string, matches: {stats: {minutesPlayed: number; goals: number}}[]) => {
        const played = matches.filter((match) => match.stats.minutesPlayed > 0);
        return {points: played.reduce((total, match) => total + match.stats.goals, 0), matchesPlayed: played.length};
    })
}));

const LALIGA = 119924;
const CHAMPIONS = 1000;
const at = (iso: string) => new Date(iso);

// Global calendar (both competitions): one matchday per weekend. Matchdays 1-3 ended, 4 is the next one.
const GLOBAL = [8, 15, 22, 29].map((day, index) => ({
    number: index + 1,
    locksAt: at(`2025-11-${String(day).padStart(2, '0')}T18:00:00Z`),
    endsAt: at(`2025-11-${String(day + 1).padStart(2, '0')}T22:00:00Z`)
}));
// A league of LaLiga only started on the second global week, so its matchdays 1 and 2 are the global 2 and 3
const LEAGUE_CALENDAR = [GLOBAL[1], GLOBAL[2]].map((matchday, index) => ({...matchday, number: index + 1}));
const NOW = at('2025-11-26T12:00:00Z');
const CLOCK_OFFSET_MS = 365 * 24 * 60 * 60 * 1000;

const match = (externalId: number, matchday: number, competitionId: number, statsSynced = true) =>
    ({externalId, date: GLOBAL[matchday - 1].locksAt, competitionId, statsSynced});

const stat = (playerId: number, matchId: number, goals: number, minutesPlayed = 90) => ({playerId, matchId, goals, minutesPlayed});

// GK 1, DEF 21-25, MID 31-33, FWD 41-43; 77 has no position
const POSITIONS = new Map<number, string>([
    [1, 'GK'], [21, 'DEF'], [22, 'DEF'], [23, 'DEF'], [24, 'DEF'], [25, 'DEF'],
    [31, 'MID'], [32, 'MID'], [33, 'MID'], [41, 'FWD'], [42, 'FWD'], [43, 'FWD']
]);

const STATS = [
    stat(41, 11, 5), stat(31, 11, 7),
    stat(41, 21, 6), stat(42, 21, 9),
    stat(1, 31, 8), stat(21, 31, 9), stat(22, 31, 7), stat(23, 31, 6), stat(24, 31, 5), stat(25, 31, 1),
    stat(31, 31, 10), stat(32, 31, 4), stat(33, 31, 3), stat(41, 31, 16), stat(42, 31, 12), stat(43, 31, 11),
    stat(41, 32, 4),            // Also in the Champions League that week
    stat(99, 31, 30, 0),        // Did not play
    stat(77, 31, 30)            // Without position
];

const card = (id: number) => ({
    externalPlayerId: id, name: `Player ${id}`, positionGroup: POSITIONS.get(id), teamName: `Team ${id}`,
    teamCompetitionIds: id === 41 ? [CHAMPIONS, LALIGA] : [LALIGA]
});

describe('PublicStatsService', () => {
    let service: PublicStatsService;
    let matches: ReturnType<typeof match>[];
    let sportsData: Record<string, jest.Mock>;
    let repository: Record<string, jest.Mock>;
    let calendar: {getCalendar: jest.Mock; now: jest.Mock; clockOffsetMs: number};

    // All initial settings for tests
    beforeEach(() => {
        jest.clearAllMocks();
        matches = [match(11, 1, LALIGA), match(21, 2, LALIGA), match(31, 3, LALIGA), match(32, 3, CHAMPIONS), match(41, 4, LALIGA)];
        sportsData = {
            findCompetitions: jest.fn().mockResolvedValue([
                {id: CHAMPIONS, name: 'Champions League', logo: 'cl.png', countryName: 'World'},
                {id: LALIGA, name: 'LaLiga', countryName: 'Spain'}
            ]),
            findMatchesBetween: jest.fn((ids: number[], from: Date, to: Date) => Promise.resolve(matches.filter((item) =>
                ids.includes(item.competitionId) && item.date.getTime() >= from.getTime() && item.date.getTime() < to.getTime()
            ))),
            findPlayerMatchStats: jest.fn((ids: number[]) => Promise.resolve(STATS.filter((item) => ids.includes(item.matchId)))),
            findPositionGroups: jest.fn((ids: number[]) => Promise.resolve(new Map([...POSITIONS].filter(([id]) => ids.includes(id))))),
            findPlayerCards: jest.fn((ids: number[]) => Promise.resolve(new Map(ids.map((id) => [id, card(id)])))),
            findFixturesBetween: jest.fn().mockResolvedValue([
                {date: GLOBAL[3].locksAt, competitionId: LALIGA, round: 'Regular Season - 14', homeTeamId: 500, awayTeamId: null},
                {date: GLOBAL[3].endsAt, competitionId: CHAMPIONS, round: 'League Stage - 5', homeTeamId: 501, awayTeamId: 500}
            ]),
            findTeams: jest.fn().mockResolvedValue(new Map([[500, {name: 'Real Madrid', logo: 'rm.png'}], [501, {name: 'Inter'}]])),
            countMatchesWithStats: jest.fn().mockResolvedValue(4),
            findSeasonTotals: jest.fn().mockResolvedValue([
                {playerId: 42, goals: 12, assists: 3}, {playerId: 41, goals: 12, assists: 0},
                {playerId: 31, goals: 2, assists: 7}, {playerId: 1, goals: 0, assists: 0}
            ])
        };
        repository = {
            countAll: jest.fn().mockResolvedValue({managers: 12, leagues: 3, teams: 10}),
            findBestTeamPoints: jest.fn().mockResolvedValue(87),
            findBestPlayerScore: jest.fn((captain: boolean) => Promise.resolve(captain
                ? {points: 36, externalPlayerId: 42, leagueId: 5, matchday: 2}
                : {points: 24, externalPlayerId: 41, leagueId: 5, matchday: 1})),
            findMostPicked: jest.fn().mockResolvedValue({externalPlayerId: 41, leagues: 1}),
            findLeagueCompetitionIds: jest.fn().mockResolvedValue([LALIGA]),
            findClosedLeagues: jest.fn().mockResolvedValue([
                {competitionIds: [LALIGA], lastClosedMatchday: 2},
                {competitionIds: [LALIGA, CHAMPIONS], lastClosedMatchday: 1}
            ])
        };
        calendar = {
            getCalendar: jest.fn((ids: number[]) => Promise.resolve(ids.length === 1 ? LEAGUE_CALENDAR : GLOBAL)),
            now: jest.fn().mockReturnValue(NOW),
            clockOffsetMs: CLOCK_OFFSET_MS
        };
        service = new PublicStatsService(sportsData as never, repository as never, calendar as never);
    });

    it('gives the global counters, counting only the matches played before now', async () => {
        // Expected: the app counts, 2 competitions and the matches with stats before the simulated now.
        const result = await service.getStats();

        expect(result.competitionId).toBeNull();
        expect(result.counters).toEqual({managers: 12, leagues: 3, teams: 10, competitions: 2, matchesWithStats: 4});
        expect(sportsData.countMatchesWithStats).toHaveBeenCalledWith([CHAMPIONS, LALIGA], NOW);
    });

    it('gives the offset of the clock of the game for the countdown', async () => {
        // Expected: the offset of the simulated clock, in milliseconds.
        const {clockOffsetMs} = await service.getStats();

        expect(clockOffsetMs).toBe(CLOCK_OFFSET_MS);
    });

    it('lists every competition for the filter, also when one is chosen', async () => {
        // Expected: id, name and logo of both competitions in the order they are read (without the country).
        const {competitions} = await service.getStats(LALIGA);

        expect(competitions).toEqual([
            {id: CHAMPIONS, name: 'Champions League', logo: 'cl.png'},
            {id: LALIGA, name: 'LaLiga', logo: undefined}
        ]);
    });

    it('ranks the players in form over the last 3 closed matchdays with the default scoring', async () => {
        // Expected: matchdays 1-3; 41 (5+6+20), 42 (0+9+12), 31 (7+0+10), 43 and 21, with 0 where they did not play;
        // the players who did not play or have no position are left out.
        const {formPlayers} = await service.getStats();

        expect(formPlayers.matchdays).toEqual([1, 2, 3]);
        expect(formPlayers.players.map((player) => [player.externalPlayerId, player.pointsByMatchday, player.total])).toEqual([
            [41, [5, 6, 20], 31], [42, [0, 9, 12], 21], [31, [7, 0, 10], 17], [43, [0, 0, 11], 11], [21, [0, 0, 9], 9]
        ]);
        expect(scorePlayerMatchday).toHaveBeenCalledWith('FWD', expect.any(Array), DEFAULT_SCORING, null, false);
    });

    it('shows the domestic league of the team of each player when no competition is chosen', async () => {
        // Expected: LaLiga for 41, whose team also plays the Champions League.
        const {formPlayers} = await service.getStats();

        expect(formPlayers.players[0]).toMatchObject({name: 'Player 41', competitionId: LALIGA, competitionName: 'LaLiga'});
    });

    it('builds the best 4-3-3 of the last closed matchday', async () => {
        // Expected: matchday 3, GK 1, the 4 best defenders (not 25), MID 31-33 and FWD 41-43, 95 points in total.
        const {teamOfTheMatchday} = await service.getStats();

        expect(teamOfTheMatchday).toMatchObject({matchday: 3, formation: '4-3-3', total: 95});
        expect(teamOfTheMatchday!.players.map((player) => [player.externalPlayerId, player.points])).toEqual([
            [1, 8], [21, 9], [22, 7], [23, 6], [24, 5], [31, 10], [32, 4], [33, 3], [41, 20], [42, 12], [43, 11]
        ]);
    });

    it('gives every match of the next matchday with the names and badges of its teams', async () => {
        // Expected: matchday 4 with both matches; a team the ETL could not link is null.
        const {nextMatchday} = await service.getStats(LALIGA);

        expect(sportsData.findFixturesBetween).toHaveBeenCalledWith([CHAMPIONS, LALIGA], GLOBAL[3].locksAt, GLOBAL[3].endsAt);
        expect(nextMatchday).toMatchObject({number: 4, locksAt: GLOBAL[3].locksAt, endsAt: GLOBAL[3].endsAt});
        expect(nextMatchday!.matches).toEqual([
            {date: GLOBAL[3].locksAt, competitionId: LALIGA, competitionName: 'LaLiga', round: 'Regular Season - 14',
                home: {name: 'Real Madrid', logo: 'rm.png'}, away: null},
            {date: GLOBAL[3].endsAt, competitionId: CHAMPIONS, competitionName: 'Champions League', round: 'League Stage - 5',
                home: {name: 'Inter'}, away: {name: 'Real Madrid', logo: 'rm.png'}}
        ]);
    });

    it('ranks the season leaders with the matches already played and synced', async () => {
        // Expected: totals of matches 11, 21, 31 and 32 (not 41, still to be played); goals 41 and 42 (tied, lowest id
        // first) and 31; assists 31 and 42; nobody with 0.
        const {leaders} = await service.getStats();

        expect(sportsData.findSeasonTotals).toHaveBeenCalledWith([11, 21, 31, 32]);
        expect(leaders.goals.map((item) => [item.externalPlayerId, item.value])).toEqual([[41, 12], [42, 12], [31, 2]]);
        expect(leaders.assists.map((item) => [item.externalPlayerId, item.value])).toEqual([[31, 7], [42, 3]]);
    });

    it('gives the records with the matchday of their league moved to the global calendar', async () => {
        // Expected: league matchday 1 is the global 2 and league matchday 2 the global 3; the most picked was a starter in
        // 1 of the 2 leagues, on the most recent of the last closed matchdays (global 3).
        const {records} = await service.getStats();

        expect(records).toEqual({
            bestTeamMatchday: 87,
            bestPlayerMatchday: {points: 24, externalPlayerId: 41, name: 'Player 41', matchday: 2},
            bestCaptainMatchday: {points: 36, externalPlayerId: 42, name: 'Player 42', matchday: 3},
            mostPicked: {externalPlayerId: 41, name: 'Player 41', matchday: 3, percentage: 50}
        });
    });

    it('with a competition chosen, only counts its matches and shows it on every player', async () => {
        // Expected: the matches and leaders of LaLiga only; 41 scores 16 on matchday 3 (without the Champions match).
        const {formPlayers, leaders, competitionId} = await service.getStats(LALIGA);

        expect(competitionId).toBe(LALIGA);
        expect(sportsData.findMatchesBetween).toHaveBeenCalledWith([LALIGA], expect.any(Date), expect.any(Date));
        expect(sportsData.findMatchesBetween).not.toHaveBeenCalledWith([CHAMPIONS, LALIGA], expect.any(Date), expect.any(Date));
        expect(formPlayers.players[0]).toMatchObject({externalPlayerId: 41, pointsByMatchday: [5, 6, 16], competitionName: 'LaLiga'});
        expect(sportsData.findSeasonTotals).toHaveBeenCalledWith([11, 21, 31]);
        expect(leaders.goals[0].competitionName).toBe('LaLiga');
    });

    it('skips the matchdays without matches of the competition or with stats still loading', async () => {
        // Expected: with the Champions League only matchday 3 has matches; with matchday 3 of LaLiga not synced, the form
        // uses matchdays 1 and 2 and the team of the matchday is the one of matchday 2.
        expect((await service.getStats(CHAMPIONS)).formPlayers.matchdays).toEqual([3]);

        matches[2] = match(31, 3, LALIGA, false);
        const result = await service.getStats(LALIGA);

        expect(result.formPlayers.matchdays).toEqual([1, 2]);
        expect(result.teamOfTheMatchday?.matchday).toBe(2);
    });

    it('works before any matchday closed and after the last one', async () => {
        // Expected: no form players, team of the matchday, next matchday or records, without errors.
        calendar.now.mockReturnValue(at('2025-11-01T12:00:00Z'));
        repository.findBestTeamPoints.mockResolvedValue(null);
        repository.findBestPlayerScore.mockResolvedValue(null);
        repository.findMostPicked.mockResolvedValue(null);
        let result = await service.getStats();

        expect(result.formPlayers).toEqual({matchdays: [], players: []});
        expect(result.teamOfTheMatchday).toBeNull();
        expect(result.records).toEqual({bestTeamMatchday: null, bestPlayerMatchday: null, bestCaptainMatchday: null, mostPicked: null});

        calendar.now.mockReturnValue(at('2025-12-10T12:00:00Z'));
        result = await service.getStats(LALIGA);
        expect(result.nextMatchday).toBeNull();
    });

    it('rejects a competition that does not exist', async () => {
        // Expected: 400 and nothing computed.
        await expect(service.getStats(7)).rejects.toBeInstanceOf(BadRequestException);
        expect(repository.countAll).not.toHaveBeenCalled();
    });

    describe('cache', () => {
        afterEach(() => jest.restoreAllMocks());

        it('computes each variant once every 10 minutes', async () => {
            // Expected: the second request of "all" is served from the cache, a competition is a new variant, and after
            // 10 minutes "all" is computed again.
            const clock = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
            await service.getStats();
            await service.getStats();
            expect(repository.countAll).toHaveBeenCalledTimes(1);

            await service.getStats(LALIGA);
            expect(repository.countAll).toHaveBeenCalledTimes(2);

            clock.mockReturnValue(1_000_000 + PUBLIC_STATS_CACHE_TTL_MS);
            await service.getStats();
            expect(repository.countAll).toHaveBeenCalledTimes(3);
        });

        it('shares the computation between requests that arrive at the same time', async () => {
            // Expected: two simultaneous requests compute the stats once and get the same result.
            const [first, second] = await Promise.all([service.getStats(), service.getStats()]);

            expect(first).toBe(second);
            expect(repository.countAll).toHaveBeenCalledTimes(1);
        });

        it('does not keep a failure', async () => {
            // Expected: the first request fails and the next one computes the stats again.
            repository.countAll.mockRejectedValueOnce(new Error('MySQL down'));

            await expect(service.getStats()).rejects.toThrow('MySQL down');
            await expect(service.getStats()).resolves.toMatchObject({counters: {managers: 12}});
            expect(repository.countAll).toHaveBeenCalledTimes(2);
        });
    });
});
