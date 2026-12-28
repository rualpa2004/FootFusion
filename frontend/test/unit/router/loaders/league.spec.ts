import type { LoaderFunctionArgs } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    joinLinkLoader,
    leagueDetailLoader,
    leaguesLoader
} from '../../../../src/router/loaders/league';
import { peekPendingJoinCode, savePendingJoinCode } from '../../../../src/router/pending-join';
import { ApiError } from '../../../../src/services/api.client';
import { getLeague, getMyLeagues } from '../../../../src/services/league.service';
import { getMatchdayScores } from '../../../../src/services/matchday.service';
import { LEAGUE_DETAIL, LEAGUE_OVERVIEW, MY_LEAGUE } from '../../../helpers/league-fixtures';
import { FINAL_SCORES, LEAGUE_MATCHDAYS, LIVE_SCORES } from '../../../helpers/matchday-fixtures';
import { MATCHDAY_11, MATCHDAY_12 } from '../../../helpers/team-fixtures';

vi.mock('../../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));

vi.mock('../../../../src/services/league.service', () => ({
    getMyLeagues: vi.fn(),
    getLeague: vi.fn(),
    getCompetitions: vi.fn()
}));

vi.mock('../../../../src/services/matchday.service', async (importOriginal) => ({
    ...await importOriginal<typeof import('../../../../src/services/matchday.service')>(),
    getMatchdayScores: vi.fn()
}));

function loaderArgs(url: string, params: Record<string, string> = {}): LoaderFunctionArgs {
    return {request: new Request(url), params, context: {}} as LoaderFunctionArgs;
}

/** Runs a loader that is expected to throw and returns what it threw. */
async function thrownBy(run: () => unknown): Promise<unknown> {
    try {
        await run();
    } catch (thrown) {
        return thrown;
    }
    throw new Error('The loader did not throw');
}

describe('joinLinkLoader', () => {
    it('saves the code of the link and redirects to the leagues page', async () => {
        // Expected: a redirect to /leagues and "A7KQ2M" saved as pending join code.
        const thrown = await thrownBy(() => joinLinkLoader(loaderArgs('http://localhost/leagues/join/a7kq2m', {code: 'a7kq2m'})));

        expect(thrown).toBeInstanceOf(Response);
        expect((thrown as Response).headers.get('Location')).toBe('/leagues');
        expect(peekPendingJoinCode()).toBe('A7KQ2M');
    });
});

describe('leaguesLoader', () => {
    beforeEach(() => {
        vi.mocked(getLeague).mockResolvedValue(LEAGUE_DETAIL);
    });

    it('returns the leagues with their rules and consumes the pending join code', async () => {
        // Expected: the league with the code and the rules of its detail, pendingJoinCode "A7KQ2M" and the code no
        // longer stored.
        vi.mocked(getMyLeagues).mockResolvedValue([MY_LEAGUE]);
        savePendingJoinCode('A7KQ2M');

        await expect(leaguesLoader(loaderArgs('http://localhost/leagues'))).resolves.toEqual({
            leagues: [LEAGUE_OVERVIEW], pendingJoinCode: 'A7KQ2M', openJoin: false
        });
        expect(getLeague).toHaveBeenCalledWith(5);
        expect(peekPendingJoinCode()).toBeNull();
    });

    it('asks to open the join dialog when the home page links with ?unirse', async () => {
        // Expected: openJoin true for /leagues?unirse=1.
        vi.mocked(getMyLeagues).mockResolvedValue([MY_LEAGUE]);

        const result = await leaguesLoader(loaderArgs('http://localhost/leagues?unirse=1'));

        expect(result.openJoin).toBe(true);
    });

    it('keeps the pending join code when the leagues cannot be loaded', async () => {
        // Expected: the error propagated and the code still stored for after the login.
        vi.mocked(getMyLeagues).mockRejectedValue(new ApiError(401, 'Unauthorized'));
        savePendingJoinCode('A7KQ2M');

        await expect(leaguesLoader(loaderArgs('http://localhost/leagues'))).rejects.toThrow('Unauthorized');
        expect(peekPendingJoinCode()).toBe('A7KQ2M');
    });
});

describe('leaguesLoader when the detail of a league fails', () => {
    it('keeps the pending join code', async () => {
        // Expected: the error propagated and the code still stored.
        vi.mocked(getMyLeagues).mockResolvedValue([MY_LEAGUE]);
        vi.mocked(getLeague).mockRejectedValue(new ApiError(401, 'Unauthorized'));
        savePendingJoinCode('A7KQ2M');

        await expect(leaguesLoader(loaderArgs('http://localhost/leagues'))).rejects.toThrow('Unauthorized');
        expect(peekPendingJoinCode()).toBe('A7KQ2M');
    });
});

describe('leagueDetailLoader', () => {
    beforeEach(() => {
        vi.mocked(getLeague).mockResolvedValue(LEAGUE_DETAIL);
        vi.mocked(getMatchdayScores).mockResolvedValue(LIVE_SCORES);
    });

    it('returns the season total with the started matchdays, the most recent first', async () => {
        // Expected: the last started matchday requested (no number), matchdays 12 and 11 (13 has not started) and no
        // matchday selected.
        const result = await leagueDetailLoader(loaderArgs('http://localhost/leagues/5', {leagueId: '5'}));

        expect(getLeague).toHaveBeenCalledWith(5);
        expect(getMatchdayScores).toHaveBeenCalledWith(5, undefined);
        expect(result).toMatchObject({league: LEAGUE_DETAIL, matchdays: [MATCHDAY_12, MATCHDAY_11], scores: LIVE_SCORES, selected: null});
    });

    it('selects a started matchday from the URL', async () => {
        // Expected: the points of matchday 11 requested and selected.
        vi.mocked(getMatchdayScores).mockResolvedValue(FINAL_SCORES);

        const result = await leagueDetailLoader(loaderArgs('http://localhost/leagues/5?jornada=11', {leagueId: '5'}));

        expect(getMatchdayScores).toHaveBeenCalledWith(5, 11);
        expect(result.selected).toBe(FINAL_SCORES);
    });

    it('shows the season total when the matchday of the URL is not available', async () => {
        // Expected: the 400 of ?jornada=99 retried without number and nothing selected.
        vi.mocked(getMatchdayScores)
            .mockRejectedValueOnce(new ApiError(400, 'Matchday not available in this league'))
            .mockResolvedValueOnce(LIVE_SCORES);

        const result = await leagueDetailLoader(loaderArgs('http://localhost/leagues/5?jornada=99', {leagueId: '5'}));

        expect(getMatchdayScores).toHaveBeenLastCalledWith(5, undefined);
        expect(result.selected).toBeNull();
    });

    it('does not select a matchday that has not started', async () => {
        // Expected: ?jornada=13 (upcoming) shows the season total.
        vi.mocked(getMatchdayScores).mockResolvedValue({...LIVE_SCORES, matchday: LEAGUE_MATCHDAYS[2], final: false, teams: []});

        const result = await leagueDetailLoader(loaderArgs('http://localhost/leagues/5?jornada=13', {leagueId: '5'}));

        expect(result.selected).toBeNull();
    });

    it('shows the league without matchdays while its competitions have no calendar', async () => {
        // Expected: no matchdays and no points, instead of an error page.
        vi.mocked(getMatchdayScores).mockRejectedValue(new ApiError(404, 'The league has no matchdays'));

        const result = await leagueDetailLoader(loaderArgs('http://localhost/leagues/5', {leagueId: '5'}));

        expect(result).toMatchObject({matchdays: [], scores: null, selected: null});
    });

    it.each([
        ['an invalid id', 'abc', undefined],
        ['a league that does not exist', '5', new ApiError(404, 'League not found')],
        ['a league the user is not a member of', '5', new ApiError(403, 'The user is not a member of this league')]
    ])('throws a 404 page for %s', async (_case, leagueId, error) => {
        // Expected: a route error response with status 404.
        if (error) {
            vi.mocked(getLeague).mockRejectedValue(error);
        }

        const thrown = await thrownBy(() => leagueDetailLoader(loaderArgs('http://localhost/leagues/x', {leagueId})));

        // data() wraps the body with its response options; the error page reads the status from them.
        expect((thrown as {init: ResponseInit}).init.status).toBe(404);
    });
});
