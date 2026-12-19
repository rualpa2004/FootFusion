import { describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../../src/services/api.client';
import { getMatchdayScores } from '../../../src/services/matchday.service';

vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));

vi.mock('../../../src/services/api.client', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../src/services/api.client')>()),
    apiRequest: vi.fn()
}));

describe('matchday points requests', () => {
    it('requests the last started matchday or a given one', async () => {
        // Expected: GET /leagues/5/matchdays and /leagues/5/matchdays/12.
        vi.mocked(apiRequest).mockResolvedValue({});

        await getMatchdayScores(5);
        await getMatchdayScores(5, 12);

        expect(vi.mocked(apiRequest).mock.calls.map(([path]) => path)).toEqual(['/leagues/5/matchdays', '/leagues/5/matchdays/12']);
    });
});
