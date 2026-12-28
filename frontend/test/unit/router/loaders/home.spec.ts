import { beforeEach, describe, expect, it, vi } from 'vitest';
import { homeLoader } from '../../../../src/router/loaders/home';
import { ApiError } from '../../../../src/services/api.client';
import { getLeague, getMyLeagues } from '../../../../src/services/league.service';
import { getMatchdayScores } from '../../../../src/services/matchday.service';
import { getLineup } from '../../../../src/services/team.service';
import { LEAGUE_DETAIL, member, MY_LEAGUE } from '../../../helpers/league-fixtures';
import { FINAL_SCORES, LIVE_SCORES, teamScore } from '../../../helpers/matchday-fixtures';
import { MATCHDAY_13, MY_LINEUP } from '../../../helpers/team-fixtures';

vi.mock('../../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));
vi.mock('../../../../src/services/league.service', () => ({getMyLeagues: vi.fn(), getLeague: vi.fn()}));
vi.mock('../../../../src/services/matchday.service', () => ({getMatchdayScores: vi.fn()}));
vi.mock('../../../../src/services/team.service', () => ({getLineup: vi.fn()}));

// MY_LEAGUE: the user's team is 21; in the league detail it is the second member with 20 + 8 live points
const MY_MEMBER = member(1, 20, {teamId: 21, livePoints: 8});
const LEAGUE = {...LEAGUE_DETAIL, members: [member(2, 30, {livePoints: 2}), MY_MEMBER, member(3, 10)]};

describe('homeLoader', () => {
    beforeEach(() => {
        vi.mocked(getMyLeagues).mockResolvedValue([MY_LEAGUE]);
        vi.mocked(getLeague).mockResolvedValue(LEAGUE);
        vi.mocked(getMatchdayScores).mockResolvedValue({...LIVE_SCORES, teams: [teamScore(1, 8, {teamId: 21})]});
        vi.mocked(getLineup).mockResolvedValue(MY_LINEUP);
    });

    it('summarizes each league with the live position, the points and the next lock', async () => {
        // Expected: 2nd with 28 points (20 + 8 live), matchday 12 provisional with 8 points, matchday 13 next with its
        // 11 starters, and the page marked as live.
        const {leagues, live} = await homeLoader();

        expect(getMatchdayScores).toHaveBeenCalledWith(5);
        expect(getLineup).toHaveBeenCalledWith(5, 21);
        expect(leagues[0]).toMatchObject({
            id: 5,
            position: 2,
            totalPoints: 20,
            livePoints: 8,
            current: {matchday: {number: 12}, final: false, points: 8, complete: true},
            next: MATCHDAY_13,
            nextStarters: 11
        });
        expect(live).toBe(true);
    });

    it('puts the leagues with provisional points before the ones with everything closed', async () => {
        // Expected: league 6 (matchday being played) before league 5 (closed matchday) and the page live.
        vi.mocked(getMyLeagues).mockResolvedValue([MY_LEAGUE, {...MY_LEAGUE, id: 6}]);
        vi.mocked(getMatchdayScores).mockImplementation(async (leagueId) => leagueId === 6 ? LIVE_SCORES : FINAL_SCORES);

        const {leagues, live} = await homeLoader();

        expect(leagues.map((league) => league.id)).toEqual([6, 5]);
        expect(live).toBe(true);
    });

    it('puts the incomplete lineups first, by the time they lock', async () => {
        // Expected: 8 and 7 (incomplete, 8 locks one day before), 5 (complete and live) and 6 (complete and closed).
        const incomplete = {...MY_LINEUP, players: MY_LINEUP.players.slice(0, 9)};
        const earlier = {...MATCHDAY_13, locksAt: '2025-11-24T17:45:00.000Z'};
        vi.mocked(getMyLeagues).mockResolvedValue([6, 5, 7, 8].map((id) => ({...MY_LEAGUE, id})));
        vi.mocked(getLineup).mockImplementation(async (leagueId) => leagueId >= 7 ? incomplete : MY_LINEUP);
        vi.mocked(getMatchdayScores).mockImplementation(async (leagueId) => {
            if (leagueId === 5) return LIVE_SCORES;
            return leagueId === 8 ? {...FINAL_SCORES, matchdays: [earlier]} : FINAL_SCORES;
        });

        const {leagues} = await homeLoader();

        expect(leagues.map((league) => league.id)).toEqual([8, 7, 5, 6]);
    });

    it('orders the leagues with nothing pending by their next lock, the ones without it last', async () => {
        // Expected: 7 (locks one day before), 6 and 5 (its season has no more matchdays).
        const earlier = {...MATCHDAY_13, locksAt: '2025-11-24T17:45:00.000Z'};
        const matchdaysOf: Record<number, typeof FINAL_SCORES.matchdays> = {5: [], 6: [MATCHDAY_13], 7: [earlier]};
        vi.mocked(getMyLeagues).mockResolvedValue([5, 6, 7].map((id) => ({...MY_LEAGUE, id})));
        vi.mocked(getMatchdayScores).mockImplementation(async (leagueId) => ({...FINAL_SCORES, matchdays: matchdaysOf[leagueId]}));

        const {leagues} = await homeLoader();

        expect(leagues.map((league) => league.id)).toEqual([7, 6, 5]);
    });

    it('shows a league whose competitions have no calendar without matchday data', async () => {
        // Expected: no position, no current or next matchday, and the page not live.
        vi.mocked(getMatchdayScores).mockRejectedValue(new ApiError(404, 'The league has no matchdays'));
        vi.mocked(getLineup).mockRejectedValue(new ApiError(404, 'The league has no matchdays'));

        const {leagues, live} = await homeLoader();

        expect(leagues[0]).toMatchObject({position: null, current: null, next: null, nextStarters: null});
        expect(live).toBe(false);
    });

    it('returns an empty list for a user without leagues', async () => {
        // Expected: no leagues and no other request.
        vi.mocked(getMyLeagues).mockResolvedValue([]);

        await expect(homeLoader()).resolves.toMatchObject({leagues: [], live: false});
        expect(getLeague).not.toHaveBeenCalled();
    });
});
