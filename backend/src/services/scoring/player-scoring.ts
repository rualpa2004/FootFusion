// Pure functions of the matchday scoring (no database access): the points of a player in a matchday from his matches,
// the final matchdays multipliers and the captain.
import { MultiplierTarget } from "../../entities/league.entity";
import { CAPTAIN_MULTIPLIER, DOMESTIC_ZONES, ScoringSettings } from "../../config/scoring.constants";
import { PositionGroup } from "../../config/league.constants";
import { MatchStats, SCORING_STRATEGIES } from "./position-scoring.strategy";

export type Zone = 'RELEGATION' | 'CHAMPIONS';

// Multipliers of the matchday, when the league has them and it is one of its final matchdays
export interface ZoneMultipliers {
    factor: number;
    target: MultiplierTarget;
}

// A match of the player in the matchday: its stats and the zone of his team in the table of that match's domestic
// league (null in the Champions League and outside the zones)
export interface PlayedMatch {
    stats: MatchStats;
    zone: Zone | null;
}

export interface PlayerMatchdayScore {
    basePoints: number;         // Average of his matches without multipliers, rounded up
    points: number;             // With the zone multipliers and the captain, rounded up
    matchesPlayed: number;
    zone: Zone | null;          // Zone whose multiplier changed his points, if any
    captain: boolean;
}

// Zone of a position in a domestic league table, or null (also for the competitions without zones)
export function zoneOf(competitionId: number, position: number, tableSize: number): Zone | null {
    const zones = DOMESTIC_ZONES[competitionId];
    if (!zones) return null;
    if (position > tableSize - zones.relegation) return 'RELEGATION';
    if (position <= zones.champions) return 'CHAMPIONS';
    return null;
}

// Multiplier of a zone: relegation x factor, Champions / factor, when the league's target includes it
export function zoneMultiplier(zone: Zone | null, multipliers: ZoneMultipliers | null): number {
    if (!zone || !multipliers) return 1;
    const targeted = multipliers.target === MultiplierTarget.BOTH || multipliers.target === MultiplierTarget[zone];
    if (!targeted) return 1;
    return zone === 'RELEGATION' ? multipliers.factor : 1 / multipliers.factor;
}

// The final matchdays: the last `finalMatchdays` of the league calendar
export function isFinalMatchday(matchdayNumber: number, lastMatchdayNumber: number, finalMatchdays: number): boolean {
    return matchdayNumber > lastMatchdayNumber - finalMatchdays;
}

/**
 * Points of a player in a matchday. Only the matches he played count (minutes > 0) and his points are their average.
 * The zone multiplier only changes the positive points of each match; the captain multiplies the result, also when it is negative.
 * The result is rounded up at the end.
 */
export function scorePlayerMatchday(
    position: PositionGroup, matches: PlayedMatch[], settings: ScoringSettings,
    multipliers: ZoneMultipliers | null, captain: boolean
): PlayerMatchdayScore {
    const played = matches.filter((match) => match.stats.minutesPlayed > 0);
    if (played.length === 0) {
        return {basePoints: 0, points: 0, matchesPlayed: 0, zone: null, captain};
    }

    const strategy = SCORING_STRATEGIES[position];
    let baseSum = 0;
    let finalSum = 0;
    let appliedZone: Zone | null = null;
    for (const match of played) {
        const points = strategy.score(match.stats, settings);
        const multiplier = points > 0 ? zoneMultiplier(match.zone, multipliers) : 1;
        if (multiplier !== 1) appliedZone = match.zone;
        baseSum += points;
        finalSum += points * multiplier;
    }

    const captainMultiplier = captain ? CAPTAIN_MULTIPLIER : 1;
    return {
        basePoints: roundUp(baseSum / played.length),
        points: roundUp(finalSum / played.length * captainMultiplier),
        matchesPlayed: played.length,
        zone: appliedZone,
        captain
    };
}

export function roundUp(value: number): number {
    return Math.ceil(Number(value.toFixed(6)));
}

export function matchdayReward(points: number, pointReward: number): number {
    return Math.max(0, points) * pointReward;       // When the points are negative there is no reward
}
