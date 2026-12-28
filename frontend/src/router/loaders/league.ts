import { data, redirect, type LoaderFunctionArgs } from "react-router-dom";
import { ApiError } from "../../services/api.client";
import { getCompetitions, getLeague, getMyLeagues, type LeagueDetail, type MyLeague } from "../../services/league.service";
import { getMatchdayScores, NO_MATCHDAYS_MESSAGE, type MatchdayScores } from "../../services/matchday.service";
import { hasStarted, startedMatchdays } from "../../utils/matchday";
import { rememberLastLeague } from "../last-league";
import { consumePendingJoinCode, savePendingJoinCode } from "../pending-join";

/** URL parameter of the standings matchday selector (/leagues/:id?jornada=5). */
export const MATCHDAY_PARAM = 'jornada';

/** URL parameter that opens the join dialog of the leagues page (/leagues?unirse=1), used by the home page. */
export const JOIN_PARAM = 'unirse';

// A league of the user with its main rules and the code to invite others, for the leagues page.
export type LeagueOverview = MyLeague & Pick<LeagueDetail, 'joinCode' | 'captainEnabled' | 'multipliers' | 'pointReward'>;

// The list of leagues does not bring the rules nor the code: they come from the detail of each league.
async function withRules(league: MyLeague): Promise<LeagueOverview> {
    const {joinCode, captainEnabled, multipliers, pointReward} = await getLeague(league.id);
    return {...league, joinCode, captainEnabled, multipliers, pointReward};
}

// Loader of LeaguesPage. The pending join code is consumed last, so it is kept when a request fails.
export async function leaguesLoader({request}: LoaderFunctionArgs) {
    const leagues = await Promise.all((await getMyLeagues()).map(withRules));
    const pendingJoinCode = consumePendingJoinCode();
    const openJoin = new URL(request.url).searchParams.has(JOIN_PARAM);
    return {leagues, pendingJoinCode, openJoin};
}

/**
 * Loader of the invitation link (/leagues/join/:code). It is outside the protected layout, so the code
 * is saved before any session check, and then sends the user to the leagues page, where the join
 * dialog opens filled in (after logging in when there was no session).
 */
export function joinLinkLoader({params}: LoaderFunctionArgs) {
    savePendingJoinCode(params.code ?? '');
    throw redirect('/leagues');
}

export async function createLeagueLoader() {
    return {competitions: await getCompetitions()};
}

/**
 * Points of the requested matchday or, when there is none or it can not be shown (400), of the last started one. The
 * response also brings the matchdays of the league and says whether one is being played. Null when the competitions of
 * the league have no calendar yet (404).
 */
async function findMatchdayScores(leagueId: number, requestedMatchday: number): Promise<MatchdayScores | null> {
    const requested = Number.isInteger(requestedMatchday) && requestedMatchday > 0 ? requestedMatchday : undefined;
    try {
        return await getMatchdayScores(leagueId, requested);
    } catch (error) {
        if (error instanceof ApiError && error.status === 400 && requested !== undefined) {
            return findMatchdayScores(leagueId, 0);
        }
        if (error instanceof ApiError && error.status === 404 && error.message === NO_MATCHDAYS_MESSAGE) {
            return null;
        }
        throw error;
    }
}

export async function leagueDetailLoader({params, request}: LoaderFunctionArgs) {
    const leagueId = Number(params.leagueId);
    if (!Number.isInteger(leagueId) || leagueId <= 0) {
        throw data('League not found', {status: 404});
    }

    try {
        const requestedMatchday = Number(new URL(request.url).searchParams.get(MATCHDAY_PARAM));
        const [league, scores] = await Promise.all([getLeague(leagueId), findMatchdayScores(leagueId, requestedMatchday)]);
        const matchdays = startedMatchdays(scores?.matchdays ?? []);
        // A matchday is shown only when it was asked for and has started; otherwise, the season total
        const selected = scores?.matchday.number === requestedMatchday && hasStarted(scores.matchday) ? scores : null;
        // The "Alineación" item of the menu opens the lineup of this league from now on
        rememberLastLeague(leagueId);
        return {league, matchdays, scores, selected, loadedAt: new Date().toISOString()};
    } catch (error) {
        // A league that does not exist and one the user is not a member of show the same "not found" page
        if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
            throw data('League not found', {status: 404});
        }
        throw error;
    }
}
