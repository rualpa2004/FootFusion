import {
    isFinalMatchday, matchdayReward, PlayedMatch, roundUp, scorePlayerMatchday, zoneMultiplier, zoneOf
} from "../../../src/services/scoring/player-scoring";
import { MatchStats } from "../../../src/services/scoring/position-scoring.strategy";
import { MultiplierTarget } from "../../../src/entities/league.entity";
import { ScoringSettings } from "../../../src/config/scoring.constants";

const LALIGA = 119924;
const BUNDESLIGA = 67162;
const LIGUE_1 = 52695;
const CHAMPIONS = 2486;

// Only the goals score (forward 3, so a goal of a forward is 3 points) to make the examples easy to follow
const SETTINGS: ScoringSettings = {
    minutesMaxPoints: 0, forwardGoalPoints: 3, assistPoints: 2, defenderCleanSheetPoints: 3, goalsConcededPenalty: 0,
    yellowCardPenalty: -1, redCardPenalty: -2, missedPenaltyPenalty: -1, ownGoalPenalty: -1, duelsWonPoints: 1,
    foulsCommittedPenalty: -1
};

function match(goals: number, values: Partial<MatchStats> = {}, zone: PlayedMatch['zone'] = null): PlayedMatch {
    return {
        zone,
        stats: {
            playerId: 1, matchId: 1, teamId: 10, minutesPlayed: 90, goals, assists: 0, yellowCards: 0, redCards: 0,
            ownGoals: 0, penaltiesMissed: 0, shotsOnTarget: 0, keyPasses: 0, saves: 0, successfulDribbles: 0,
            duelsWon: 0, foulsCommitted: 0, goalsConcededOnPitch: 1, ...values
        }
    };
}

const RELEGATION_X2 = {factor: 2, target: MultiplierTarget.RELEGATION};
const BOTH_X2 = {factor: 2, target: MultiplierTarget.BOTH};

describe('player scoring', () => {
    describe('scorePlayerMatchday', () => {
        it('a player without matches scores 0', () => {
            // Expected: 0 points and 0 matches.
            expect(scorePlayerMatchday('FWD', [], SETTINGS, null, false))
                .toEqual({basePoints: 0, points: 0, matchesPlayed: 0, zone: null, captain: false});
        });

        it('averages the matches he played and ignores the ones he did not', () => {
            // Two matches with 1 and 2 goals (3 and 6 points) and one on the bench (0 minutes).
            // Expected: (3 + 6) / 2 = 4.5 -> 5, two matches played.
            const matches = [match(1), match(2), match(3, {minutesPlayed: 0})];
            expect(scorePlayerMatchday('FWD', matches, SETTINGS, null, false))
                .toMatchObject({basePoints: 5, points: 5, matchesPlayed: 2});
        });

        it('the captain multiplies by 1.5 and the result is rounded up once', () => {
            // Matches of 3 and 6 points: (3 + 6) / 2 * 1.5 = 6.75.
            // Expected: 7 (rounding the average first would give 5 * 1.5 = 7.5 -> 8).
            expect(scorePlayerMatchday('FWD', [match(1), match(2)], SETTINGS, null, true))
                .toMatchObject({basePoints: 5, points: 7, captain: true});
        });

        it('the captain also multiplies negative points', () => {
            // A red card: -2 * 1.5 = -3.
            // Expected: -3.
            expect(scorePlayerMatchday('FWD', [match(0, {redCards: 1})], SETTINGS, null, true).points).toBe(-3);
        });

        it('a negative captain score is rounded up too', () => {
            // A yellow card -1 * 1.5 = -1.5.
            // Expected: -1 (ceil).
            expect(scorePlayerMatchday('FWD', [match(0, {yellowCards: 1})], SETTINGS, null, true).points).toBe(-1);
        });

        it('the relegation multiplier only changes the positive points of the domestic league match', () => {
            // A LaLiga match in the relegation zone with 6 points (x2 = 12) and a Champions match with 3 points
            // (no zone). Expected: (12 + 3) / 2 = 7.5 -> 8; base (6 + 3) / 2 = 4.5 -> 5.
            const matches = [match(2, {}, 'RELEGATION'), match(1)];
            expect(scorePlayerMatchday('FWD', matches, SETTINGS, RELEGATION_X2, false))
                .toMatchObject({basePoints: 5, points: 8, zone: 'RELEGATION'});
        });

        it('negative points are not multiplied by the zone', () => {
            // A red card (-2) in the relegation zone.
            // Expected: -2, and no zone shown because the multiplier did not change anything.
            expect(scorePlayerMatchday('FWD', [match(0, {redCards: 1}, 'RELEGATION')], SETTINGS, RELEGATION_X2, false))
                .toMatchObject({points: -2, zone: null});
        });

        it('the Champions zone divides the positive points', () => {
            // 2 goals (6 points) in the Champions zone with factor 2.
            // Expected: 3.
            expect(scorePlayerMatchday('FWD', [match(2, {}, 'CHAMPIONS')], SETTINGS, BOTH_X2, false))
                .toMatchObject({basePoints: 6, points: 3, zone: 'CHAMPIONS'});
        });

        it('zone, then captain, then one rounding', () => {
            // 1 goal (3) in the Champions zone with factor 3 -> 1; captain 1.5.
            // Expected: ceil(1.5) = 2.
            const multipliers = {factor: 3, target: MultiplierTarget.CHAMPIONS};
            expect(scorePlayerMatchday('FWD', [match(1, {}, 'CHAMPIONS')], SETTINGS, multipliers, true).points).toBe(2);
        });
    });

    describe('zoneOf', () => {
        it.each([
            [LALIGA, 1, 20, 'CHAMPIONS'], [LALIGA, 4, 20, 'CHAMPIONS'], [LALIGA, 5, 20, null],
            [LALIGA, 17, 20, null], [LALIGA, 18, 20, 'RELEGATION'], [LALIGA, 20, 20, 'RELEGATION'],
            [BUNDESLIGA, 16, 18, null], [BUNDESLIGA, 17, 18, 'RELEGATION'],
            [LIGUE_1, 3, 18, 'CHAMPIONS'], [LIGUE_1, 4, 18, null],
            [CHAMPIONS, 1, 36, null]
        ])('competition %i, position %i of %i -> %s', (competitionId, position, size, zone) => {
            // Expected: the direct places of 2025/26; the Champions League has no zones.
            expect(zoneOf(competitionId, position, size)).toBe(zone);
        });
    });

    describe('zoneMultiplier', () => {
        it.each([
            ['RELEGATION', MultiplierTarget.RELEGATION, 3],
            ['RELEGATION', MultiplierTarget.BOTH, 3],
            ['RELEGATION', MultiplierTarget.CHAMPIONS, 1],
            ['CHAMPIONS', MultiplierTarget.CHAMPIONS, 1 / 3],
            ['CHAMPIONS', MultiplierTarget.RELEGATION, 1]
        ] as const)('zone %s with target %s', (zone, target, multiplier) => {
            // Expected: x factor in relegation, / factor in Champions, 1 when the target does not include the zone.
            expect(zoneMultiplier(zone, {factor: 3, target})).toBe(multiplier);
        });

        it('is 1 without zone or without multipliers', () => {
            // Expected: 1 in both cases.
            expect(zoneMultiplier(null, BOTH_X2)).toBe(1);
            expect(zoneMultiplier('RELEGATION', null)).toBe(1);
        });
    });

    it('isFinalMatchday: the last N matchdays of the calendar', () => {
        // Calendar of 38 matchdays, the last 3. Expected: 35 no; 36, 37 and 38 yes.
        expect(isFinalMatchday(35, 38, 3)).toBe(false);
        expect([36, 37, 38].every((number) => isFinalMatchday(number, 38, 3))).toBe(true);
    });

    it('matchdayReward: money per point, never negative', () => {
        // Expected: 12 points x 100,000 = 1,200,000; negative or 0 points give 0.
        expect(matchdayReward(12, 100_000)).toBe(1_200_000);
        expect(matchdayReward(-5, 100_000)).toBe(0);
        expect(matchdayReward(0, 300_000)).toBe(0);
    });

    it('roundUp ignores float errors', () => {
        // Expected: 3.0000000000000004 -> 3; 3.2 -> 4; -1.5 -> -1.
        expect(roundUp(3.0000000000000004)).toBe(3);
        expect(roundUp(3.2)).toBe(4);
        expect(roundUp(-1.5)).toBe(-1);
    });
});
