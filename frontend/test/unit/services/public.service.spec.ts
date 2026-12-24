import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../src/services/api.client';
import { getPublicStats } from '../../../src/services/public.service';
import { PUBLIC_STATS } from '../../helpers/public-fixtures';

const {getIdToken} = vi.hoisted(() => ({getIdToken: vi.fn()}));
const fetchMock = vi.fn();

vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: {getIdToken}, authStateReady: async () => {}}}));

describe('getPublicStats', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', fetchMock);
        fetchMock.mockResolvedValue({ok: true, json: async () => PUBLIC_STATS});
    });

    it('asks for the stats without the token, even with a session', async () => {
        // Expected: the global stats, no Authorization header and no token requested from Firebase.
        await expect(getPublicStats()).resolves.toEqual(PUBLIC_STATS);

        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toMatch(/\/public\/stats$/);
        expect(options.headers).not.toHaveProperty('Authorization');
        expect(getIdToken).not.toHaveBeenCalled();
    });

    it('asks for the stats of one competition', async () => {
        // Expected: the competition in the query string.
        await getPublicStats(2);

        expect(fetchMock.mock.calls[0][0]).toMatch(/\/public\/stats\?competition=2$/);
    });

    it('throws the status and the message of a failed response', async () => {
        // Expected: an ApiError with the 400 of the backend.
        fetchMock.mockResolvedValue({ok: false, status: 400, json: async () => ({message: 'Unknown competition'})});

        const error = await getPublicStats(999).catch((reason: unknown) => reason);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({status: 400, message: 'Unknown competition'});
    });
});
