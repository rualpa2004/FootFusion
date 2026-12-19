// Rules to show the points of a matchday. Pure functions, so the pages only render their result.
import type { LeagueMember } from "../services/league.service";
import type { MatchdayScores, ScoreZone, TeamMatchdayScore } from "../services/matchday.service";
import type { Matchday } from "../services/team.service";

/** A team in the ranking of one matchday. Members without a lineup score 0 and have no starters. */
export interface MatchdayStanding {
    position: number;
    teamId: number;
    userName: string;
    teamName: string;
    points: number;
    hasLineup: boolean;
    complete: boolean;
    startersCount: number;
    /** Money earned, only for the user's own team in a closed matchday (the others' is private). */
    reward: number | null;
    isCurrentUser: boolean;
}

export function hasStarted(matchday: Matchday): boolean {
    return matchday.status !== 'UPCOMING';
}

/** Matchdays that can be chosen to see their points: the started ones, the most recent first. */
export function startedMatchdays(matchdays: Matchday[]): Matchday[] {
    return matchdays.filter(hasStarted).sort((a, b) => b.number - a.number);
}

/** The points of these scores can still change: the matchday started and has not been closed yet. */
export function isProvisional(scores: MatchdayScores): boolean {
    return hasStarted(scores.matchday) && !scores.final;
}

/** Option of the matchday selectors: "Jornada 16 · en directo". */
export function matchdayOptionLabel(matchday: Matchday): string {
    return matchday.status === 'LIVE' ? `Jornada ${matchday.number} · en directo` : `Jornada ${matchday.number}`;
}

/**
 * Ranking of one matchday. The backend sends only the teams with a lineup, ordered by points; the members without one
 * are added with 0 points. Ties keep the order of the league ranking (the order of `members`).
 */
export function buildMatchdayStandings(teams: TeamMatchdayScore[], members: LeagueMember[], currentUserId: number): MatchdayStanding[] {
    const teamsById = new Map(teams.map((team) => [team.teamId, team]));
    const rows = members.map((member, rankingIndex) => {
        const team = teamsById.get(member.teamId);
        const isCurrentUser = member.userId === currentUserId;
        return {
            rankingIndex,
            teamId: member.teamId,
            userName: member.userName,
            teamName: member.teamName,
            points: team?.points ?? 0,
            hasLineup: team !== undefined,
            complete: team?.complete ?? false,
            startersCount: team?.starters.length ?? 0,
            reward: isCurrentUser ? team?.reward ?? null : null,
            isCurrentUser
        };
    });
    rows.sort((a, b) => b.points - a.points || a.rankingIndex - b.rankingIndex);
    return rows.map(({rankingIndex: _rankingIndex, ...row}, index) => ({...row, position: index + 1}));
}

/** Average points of the league on a matchday, rounded up like every score of the app. */
export function matchdayAverage(standings: MatchdayStanding[]): number {
    if (standings.length === 0) return 0;
    return Math.ceil(standings.reduce((sum, standing) => sum + standing.points, 0) / standings.length);
}

const ZONE_LABELS: Record<ScoreZone, string> = {RELEGATION: 'Descenso', CHAMPIONS: 'Champions'};

/** Chip of a starter whose points were multiplied in the final matchdays: "Descenso ×2" or "Champions ÷2". */
export function zoneLabel(zone: ScoreZone, factor: number | null): string {
    if (factor === null) return ZONE_LABELS[zone];
    return zone === 'RELEGATION' ? `${ZONE_LABELS[zone]} ×${factor}` : `${ZONE_LABELS[zone]} ÷${factor}`;
}
