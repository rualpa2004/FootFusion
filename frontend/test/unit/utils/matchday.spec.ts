import { describe, expect, it } from 'vitest';
import {
    buildMatchdayStandings,
    hasStarted,
    isProvisional,
    matchdayAverage,
    matchdayOptionLabel,
    startedMatchdays,
    zoneLabel
} from '../../../src/utils/matchday';
import { member } from '../../helpers/league-fixtures';
import { FINAL_SCORES, LEAGUE_MATCHDAYS, LIVE_SCORES, starter, teamScore } from '../../helpers/matchday-fixtures';
import { MATCHDAY_11, MATCHDAY_12, MATCHDAY_13 } from '../../helpers/team-fixtures';

describe('hasStarted and startedMatchdays', () => {
    it('treats live and closed matchdays as started', () => {
        // Expected: true for 11 (closed) and 12 (live), false for 13 (upcoming).
        expect([MATCHDAY_11, MATCHDAY_12, MATCHDAY_13].map(hasStarted)).toEqual([true, true, false]);
    });

    it('lists only the started matchdays, the most recent first', () => {
        // Expected: 12 and 11.
        expect(startedMatchdays(LEAGUE_MATCHDAYS).map((matchday) => matchday.number)).toEqual([12, 11]);
    });
});

describe('isProvisional', () => {
    it('is true for a started matchday not closed yet', () => {
        // Expected: true for the live matchday, false for the closed one.
        expect([isProvisional(LIVE_SCORES), isProvisional(FINAL_SCORES)]).toEqual([true, false]);
    });

    it('is false for a matchday that has not started', () => {
        // Expected: false, there are no points yet.
        expect(isProvisional({...LIVE_SCORES, matchday: MATCHDAY_13})).toBe(false);
    });
});

describe('matchdayOptionLabel', () => {
    it('marks the matchday being played', () => {
        // Expected: "Jornada 12 · en directo" and "Jornada 11".
        expect([matchdayOptionLabel(MATCHDAY_12), matchdayOptionLabel(MATCHDAY_11)]).toEqual(['Jornada 12 · en directo', 'Jornada 11']);
    });
});

describe('buildMatchdayStandings', () => {
    const members = [member(2, 30), member(1, 20), member(3, 10)];

    it('orders by points and adds the members without lineup with 0 points', () => {
        // Expected: user 1 (23), user 2 (10) and user 3 (no lineup, 0) in positions 1 to 3.
        const standings = buildMatchdayStandings(LIVE_SCORES.teams, members, 1);

        expect(standings.map((row) => [row.position, row.teamId, row.points, row.hasLineup])).toEqual([
            [1, 101, 23, true],
            [2, 102, 10, true],
            [3, 103, 0, false]
        ]);
    });

    it('keeps the order of the league ranking between teams with the same points', () => {
        // Expected: users 2, 1 and 3 (their ranking order) when all have 0 points.
        const standings = buildMatchdayStandings([teamScore(1, 0), teamScore(3, 0)], members, 1);

        expect(standings.map((row) => row.teamId)).toEqual([102, 101, 103]);
    });

    it('shows the reward only to its owner', () => {
        // Expected: 4,1 M for user 1 (current user), null for user 2 although the backend sent 5 M.
        const standings = buildMatchdayStandings(FINAL_SCORES.teams, members, 1);

        expect(standings.map((row) => [row.teamId, row.reward])).toEqual([[102, null], [101, 4_100_000], [103, null]]);
    });

    it('marks an incomplete lineup and counts its starters', () => {
        // Expected: complete false and 9 starters.
        const starters = Array.from({length: 9}, (_, index) => starter(`MID${index + 1}`, index + 1, 2));
        const incomplete = teamScore(1, 0, {complete: false, starters});
        const [row] = buildMatchdayStandings([incomplete], [member(1, 0)], 1);

        expect([row.complete, row.startersCount]).toEqual([false, 9]);
    });
});

describe('matchdayAverage', () => {
    it('rounds the average up', () => {
        // Expected: (23 + 10 + 0) / 3 = 11 → 11; (23 + 10) / 2 = 16,5 → 17.
        const members = [member(1, 0), member(2, 0)];
        expect(matchdayAverage(buildMatchdayStandings(LIVE_SCORES.teams, [...members, member(3, 0)], 1))).toBe(11);
        expect(matchdayAverage(buildMatchdayStandings(LIVE_SCORES.teams, members, 1))).toBe(17);
    });

    it('is 0 without teams', () => {
        // Expected: 0, not NaN.
        expect(matchdayAverage([])).toBe(0);
    });
});

describe('zoneLabel', () => {
    it('shows the factor of the league', () => {
        // Expected: "Descenso ×2" and "Champions ÷2".
        expect([zoneLabel('RELEGATION', 2), zoneLabel('CHAMPIONS', 2)]).toEqual(['Descenso ×2', 'Champions ÷2']);
    });

    it('shows only the zone when the factor is unknown', () => {
        // Expected: "Descenso".
        expect(zoneLabel('RELEGATION', null)).toBe('Descenso');
    });
});
