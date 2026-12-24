import type { LoaderFunctionArgs } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { landingLoader, nextMatchdayLoader } from '../../../../src/router/loaders/public';
import { ApiError } from '../../../../src/services/api.client';
import { getPublicStats } from '../../../../src/services/public.service';
import { PUBLIC_STATS } from '../../../helpers/public-fixtures';

const {auth} = vi.hoisted(() => ({
    auth: {currentUser: null as {emailVerified: boolean} | null, authStateReady: async () => {}}
}));

vi.mock('../../../../src/config/firebase', () => ({auth}));
vi.mock('../../../../src/services/public.service', () => ({getPublicStats: vi.fn()}));

function load(search = '') {
    return landingLoader({request: new Request(`http://localhost/${search}`), params: {}} as LoaderFunctionArgs);
}

describe('public loaders', () => {
    beforeEach(() => {
        auth.currentUser = null;
        vi.mocked(getPublicStats).mockResolvedValue(PUBLIC_STATS);
    });

    describe('landingLoader', () => {
        it('loads the stats of every competition for a visitor', async () => {
            // Expected: no competition requested and signedIn false.
            await expect(load()).resolves.toEqual({signedIn: false, stats: PUBLIC_STATS});
            expect(getPublicStats).toHaveBeenCalledWith(undefined);
        });

        it('loads the competition of the URL', async () => {
            // Expected: the id as a number.
            await load('?competicion=2');

            expect(getPublicStats).toHaveBeenCalledWith(2);
        });

        it('ignores a competition that is not a number', async () => {
            // Expected: the stats of every competition, without sending the text to the backend.
            await load('?competicion=abc');

            expect(getPublicStats).toHaveBeenCalledExactlyOnceWith(undefined);
        });

        it('falls back to every competition when the one of the URL does not exist', async () => {
            // Expected: a second request without competition and its stats.
            vi.mocked(getPublicStats).mockRejectedValueOnce(new ApiError(400, 'Unknown competition'));

            await expect(load('?competicion=999')).resolves.toMatchObject({stats: PUBLIC_STATS});
            expect(getPublicStats).toHaveBeenCalledTimes(2);
        });

        it('shows the page without stats when they can not be loaded', async () => {
            // Expected: stats null instead of the error page, and only one request.
            vi.spyOn(console, 'error').mockImplementation(() => {});
            vi.mocked(getPublicStats).mockRejectedValue(new TypeError('Failed to fetch'));

            await expect(load()).resolves.toEqual({signedIn: false, stats: null});
            expect(getPublicStats).toHaveBeenCalledTimes(1);
        });

        it.each([[true], [false]])('is signed in only with a verified email (%s)', async (emailVerified) => {
            // Expected: signedIn equal to the verification of the email.
            auth.currentUser = {emailVerified};

            await expect(load()).resolves.toMatchObject({signedIn: emailVerified});
        });
    });

    describe('nextMatchdayLoader', () => {
        it('returns only the data of the next matchday', async () => {
            // Expected: matchday, competitions, clock offset and session.
            await expect(nextMatchdayLoader()).resolves.toEqual({
                signedIn: false,
                competitions: PUBLIC_STATS.competitions,
                nextMatchday: PUBLIC_STATS.nextMatchday,
                clockOffsetMs: PUBLIC_STATS.clockOffsetMs
            });
        });

        it('lets the error reach the error page', async () => {
            // Expected: the promise is rejected, because the page has nothing to show.
            vi.mocked(getPublicStats).mockRejectedValue(new TypeError('Failed to fetch'));

            await expect(nextMatchdayLoader()).rejects.toThrow('Failed to fetch');
        });
    });
});
