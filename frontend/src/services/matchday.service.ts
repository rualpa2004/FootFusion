import type { PositionGroup } from "../config/league.constants";
import { apiRequest } from "./api.client";
import type { Matchday } from "./team.service";

// Types of the matchday points endpoints (GET /leagues/:id/matchdays and /matchdays/:number)

export type ScoreZone = 'RELEGATION' | 'CHAMPIONS';

/** A starter of a team on a matchday with his points. */
export interface StarterScore {
    slot: string;
    playerPropertyId: number;
    externalPlayerId: number;
    name: string;
    photo?: string;
    positionGroup?: PositionGroup;
    teamName?: string;
    teamLogo?: string;
    basePoints: number;         //Average of his matches without multipliers
    points: number;             //With the zone multiplier and the captain
    matchesPlayed: number;
    captain: boolean;
    zone: ScoreZone | null;
}

/** Result of a team on a matchday. Teams without a lineup do not come. */
export interface TeamMatchdayScore {
    teamId: number;
    teamName: string;
    userId: number;
    userName: string;
    formation: string;
    complete: boolean;          //false: less than 11 starters, the team scores 0
    points: number;
    reward: number | null;      //Only when the matchday is closed (final)
    starters: StarterScore[];
}

/** Points of the teams of a league on a matchday, ordered by points. */
export interface MatchdayScores {
    matchday: Matchday;
    final: boolean;             //Closed: the points will not change; otherwise they are provisional
    teams: TeamMatchdayScore[];
    matchdays: Matchday[];      //Matchdays of the league, for the selectors
}

export const NO_MATCHDAYS_MESSAGE = 'The league has no matchdays';

/** Points of a matchday; without number, the last one that has started (or the first one when none has). */
export function getMatchdayScores(leagueId: number, matchday?: number): Promise<MatchdayScores> {
    const path = matchday === undefined ? `/leagues/${leagueId}/matchdays` : `/leagues/${leagueId}/matchdays/${matchday}`;
    return apiRequest<MatchdayScores>(path);
}
