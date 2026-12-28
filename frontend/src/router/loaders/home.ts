import { LINEUP_SIZE } from "../../config/lineup.constants";
import { ApiError } from "../../services/api.client";
import { getLeague, getMyLeagues, type MyLeague } from "../../services/league.service";
import { getMatchdayScores, type MatchdayScores } from "../../services/matchday.service";
import { getLineup, type Matchday } from "../../services/team.service";
import { hasStarted } from "../../utils/matchday";

// Points of the user's team in the last started matchday of a league.
export interface HomeMatchday {
    matchday: Matchday;
    final: boolean;
    points: number;
    complete: boolean;
    reward: number | null;
}

// One of the user's leagues on the home page.
export interface HomeLeague {
    id: number;
    name: string;
    teamId: number;
    teamName: string;
    competitionNames: string[];
    membersCount: number;
    budget: number;
    // Position counting the live points, like the league ranking; null before the first matchday.
    position: number | null;
    totalPoints: number;
    livePoints: number;
    // Last started matchday; null when none has started (or the points could not be read).
    current: HomeMatchday | null;
    // Next matchday to be played, with the starters already saved for it.
    next: Matchday | null;
    nextStarters: number | null;
}

async function orNull<T>(request: Promise<T>): Promise<T | null> {
    try {
        return await request;
    } catch (error) {
        // A league without calendar (404) or a finished season (400) only hides that part of the card
        if (error instanceof ApiError && (error.status === 400 || error.status === 404)) return null;
        throw error;
    }
}

function currentMatchday(scores: MatchdayScores | null, teamId: number): HomeMatchday | null {
    if (!scores || !hasStarted(scores.matchday)) return null;
    const team = scores.teams.find((item) => item.teamId === teamId);
    return {
        matchday: scores.matchday,
        final: scores.final,
        points: team?.points ?? 0,
        complete: team?.complete ?? false,
        reward: team?.reward ?? null
    };
}

// Everything a league card shows (league, matchday points and lineup).
async function summarize(league: MyLeague): Promise<HomeLeague> {
    const teamId = league.team.id;
    const [detail, scores, lineup] = await Promise.all([
        getLeague(league.id),
        orNull(getMatchdayScores(league.id)),
        orNull(getLineup(league.id, teamId))
    ]);
    const index = detail.members.findIndex((member) => member.teamId === teamId);
    const me = detail.members[index];
    const current = currentMatchday(scores, teamId);
    const next = scores?.matchdays.find((matchday) => matchday.status === 'UPCOMING') ?? null;

    return {
        id: league.id,
        name: league.name,
        teamId,
        teamName: league.team.name,
        competitionNames: league.competitions.map((competition) => competition.name),
        membersCount: league.membersCount,
        budget: league.team.budget,
        position: current && index >= 0 ? index + 1 : null,
        totalPoints: me?.totalPoints ?? league.team.totalPoints,
        livePoints: me?.livePoints ?? 0,
        current,
        next,
        // The lineup without matchday is the one of the next matchday; it only counts when it is that one
        nextStarters: next && lineup?.matchday.number === next.number ? lineup.players.length : null
    };
}

/** The points of the league can still change: its last started matchday has not been closed. */
export function hasProvisionalPoints(league: HomeLeague): boolean {
    return league.current !== null && !league.current.final;
}

// The lineup of the next matchday still has empty slots.
export function hasIncompleteLineup(league: HomeLeague): boolean {
    return league.nextStarters !== null && league.nextStarters < LINEUP_SIZE;
}

// Every league has a next matchday and its eleven starters are already saved.
export function areLineupsReady(leagues: HomeLeague[]): boolean {
    return leagues.length > 0 && leagues.every((league) => league.nextStarters === LINEUP_SIZE);
}

// What needs attention first: an incomplete lineup, then provisional points, then the rest.
function attentionLevel(league: HomeLeague): number {
    if (hasIncompleteLineup(league)) return 0;
    return hasProvisionalPoints(league) ? 1 : 2;
}

// Time of the next lineup lock; a league without a next matchday goes after the others.
function lockTime(league: HomeLeague): number {
    return league.next ? new Date(league.next.locksAt).getTime() : Number.MAX_SAFE_INTEGER;
}

// Loader of HomePage: a summary of each league of the user, by what needs attention first and then by the next lock.
export async function homeLoader() {
    const leagues = await Promise.all((await getMyLeagues()).map(summarize));
    const ordered = [...leagues].sort((a, b) => attentionLevel(a) - attentionLevel(b) || lockTime(a) - lockTime(b));
    return {leagues: ordered, live: ordered.some(hasProvisionalPoints), loadedAt: new Date().toISOString()};
}
