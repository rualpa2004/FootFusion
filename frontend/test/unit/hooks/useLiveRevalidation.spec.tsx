import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIVE_REFRESH_MS, useLiveRevalidation } from '../../../src/hooks/useLiveRevalidation';

const revalidate = vi.fn();

vi.mock('react-router-dom', () => ({useRevalidator: () => ({revalidate, state: 'idle'})}));

function setVisibility(state: DocumentVisibilityState): void {
    Object.defineProperty(document, 'visibilityState', {configurable: true, value: state});
}

describe('useLiveRevalidation', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        revalidate.mockClear();
        setVisibility('visible');
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('reloads the page every minute while a matchday is live', () => {
        // Expected: 2 reloads after 2 minutes.
        renderHook(() => useLiveRevalidation(true));

        vi.advanceTimersByTime(2 * LIVE_REFRESH_MS);

        expect(revalidate).toHaveBeenCalledTimes(2);
    });

    it('does nothing when no matchday is live', () => {
        // Expected: no reload.
        renderHook(() => useLiveRevalidation(false));

        vi.advanceTimersByTime(2 * LIVE_REFRESH_MS);

        expect(revalidate).not.toHaveBeenCalled();
    });

    it('waits while the tab is hidden and reloads when the user comes back', () => {
        // Expected: no reload while hidden, one when the tab is visible again.
        renderHook(() => useLiveRevalidation(true));
        setVisibility('hidden');
        vi.advanceTimersByTime(LIVE_REFRESH_MS);
        expect(revalidate).not.toHaveBeenCalled();

        setVisibility('visible');
        document.dispatchEvent(new Event('visibilitychange'));

        expect(revalidate).toHaveBeenCalledTimes(1);
    });

    it('stops when the page is left', () => {
        // Expected: no reload after unmounting.
        const {unmount} = renderHook(() => useLiveRevalidation(true));

        unmount();
        vi.advanceTimersByTime(LIVE_REFRESH_MS);

        expect(revalidate).not.toHaveBeenCalled();
    });
});
