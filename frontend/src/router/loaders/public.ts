import type { LoaderFunctionArgs } from "react-router-dom";
import { auth } from "../../config/firebase";
import { ApiError } from "../../services/api.client";
import { getPublicStats, type PublicStats } from "../../services/public.service";

export const COMPETITION_PARAM = 'competicion';

// The public pages are the same with a session; only their buttons change.
async function isSignedIn(): Promise<boolean> {
    await auth.authStateReady();
    return auth.currentUser?.emailVerified ?? false;
}

function readCompetition(request: Request): number | undefined {
    const value = new URL(request.url).searchParams.get(COMPETITION_PARAM) ?? '';
    return /^\d+$/.test(value) ? Number(value) : undefined;
}

async function findStats(competitionId?: number): Promise<PublicStats | null> {
    try {
        return await getPublicStats(competitionId);
    } catch (error) {
        // A competition that does not exist (old or edited link): the stats of all of them
        if (error instanceof ApiError && error.status === 400 && competitionId !== undefined) {
            return findStats();
        }
        console.error('Failed to load the public stats', error);
        return null;
    }
}

// The page also presents the app, so it is shown without the stats (null) when they can not be loaded.
export async function landingLoader({request}: LoaderFunctionArgs) {
    const [signedIn, stats] = await Promise.all([isSignedIn(), findStats(readCompetition(request))]);
    return {signedIn, stats};
}

// Without the matches this page has nothing to show, so a failure goes to the error page.
export async function nextMatchdayLoader() {
    const [signedIn, stats] = await Promise.all([isSignedIn(), getPublicStats()]);
    return {signedIn, competitions: stats.competitions, nextMatchday: stats.nextMatchday, clockOffsetMs: stats.clockOffsetMs};
}
