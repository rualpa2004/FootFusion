import { useEffect } from "react";
import { useRevalidator } from "react-router-dom";

/** Time between two reloads of a page with a matchday being played. */
export const LIVE_REFRESH_MS = 60_000;

/**
 * While `live` is true, runs the loaders of the page again every minute and when the user comes back to the tab, so
 * the provisional points of the matchday being played stay up to date. A hidden tab does not ask for anything.
 */
export function useLiveRevalidation(live: boolean): void {
    const {revalidate} = useRevalidator();

    useEffect(() => {
        if (!live) return;
        const reloadIfVisible = () => {
            if (document.visibilityState === 'visible') void revalidate();
        };
        const timer = window.setInterval(reloadIfVisible, LIVE_REFRESH_MS);
        document.addEventListener('visibilitychange', reloadIfVisible);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', reloadIfVisible);
        };
    }, [live, revalidate]);
}
