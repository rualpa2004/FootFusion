import type { MatchdayScores, StarterScore, TeamMatchdayScore } from '../../src/services/matchday.service';
import { MATCHDAY_11, MATCHDAY_12, MATCHDAY_13, MY_LINEUP } from './team-fixtures';

// Sample data of the matchday points endpoints (GET /leagues/:id/matchdays[/:number]) shared by the points tests.

export const LEAGUE_MATCHDAYS = [MATCHDAY_11, MATCHDAY_12, MATCHDAY_13];

/** A starter that played one match and scored `points` (no captain, no multiplier). */
export function starter(slot: string, playerPropertyId: number, points: number, overrides: Partial<StarterScore> = {}): StarterScore {
    return {
        slot,
        playerPropertyId,
        externalPlayerId: 9000 + playerPropertyId,
        name: `Player ${playerPropertyId}`,
        teamName: 'Athletic Club',
        basePoints: points,
        points,
        matchesPlayed: 1,
        captain: false,
        zone: null,
        ...overrides
    };
}

/** The 11 starters of MY_LINEUP with 2 points each, except the captain (player 11): 4 × 1,5 = 6 points. */
export function myStarters(): StarterScore[] {
    return MY_LINEUP.players.map(({slot, playerPropertyId}) => playerPropertyId === 11
        ? starter(slot, playerPropertyId, 6, {basePoints: 4, captain: true})
        : starter(slot, playerPropertyId, 2));
}

/** Result of the team of the member `userId` (team 100 + userId, as in the league fixtures). */
export function teamScore(userId: number, points: number, overrides: Partial<TeamMatchdayScore> = {}): TeamMatchdayScore {
    return {
        teamId: 100 + userId,
        teamName: `Equipo ${userId}`,
        userId,
        userName: `Manager ${userId}`,
        formation: '4-3-3',
        complete: true,
        points,
        reward: null,
        starters: [],
        ...overrides
    };
}

/** Points of matchday 11 (closed and scored) with the rewards already paid. */
export const FINAL_SCORES: MatchdayScores = {
    matchday: MATCHDAY_11,
    final: true,
    teams: [teamScore(2, 50, {reward: 5_000_000}), teamScore(1, 40, {reward: 4_100_000})],
    matchdays: LEAGUE_MATCHDAYS
};

/** Provisional points of matchday 12, being played. */
export const LIVE_SCORES: MatchdayScores = {
    matchday: MATCHDAY_12,
    final: false,
    teams: [teamScore(1, 23), teamScore(2, 10)],
    matchdays: LEAGUE_MATCHDAYS
};
