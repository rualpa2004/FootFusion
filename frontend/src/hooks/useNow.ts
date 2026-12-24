import { useEffect, useState } from "react";

export const CLOCK_TICK_MS = 60_000;

/** Current time in milliseconds, updated every minute. */
export function useNow(): number {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
        return () => clearInterval(interval);
    }, []);

    return now;
}
