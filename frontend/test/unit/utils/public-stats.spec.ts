import { describe, expect, it } from 'vitest';
import { matchesByCompetition, matchesByDay, matchesSummary, playersBySlot, roundLabel } from '../../../src/utils/public-stats';
import { fixture, IDEAL_PLAYERS, NEXT_MATCHES } from '../../helpers/public-fixtures';

describe('roundLabel', () => {
    it.each([
        ['Regular Season - 17', 'J17'],
        ['League Stage - 6', 'J6'],
        ['Round of 16', 'Octavos'],
        ['Quarter-finals', 'Cuartos'],
        ['Final', 'Final'],
        ['Unknown round', 'Unknown round'],
        [null, null]
    ])('shows "%s" as "%s"', (round, expected) => {
        // Expected: the short Spanish name; a round that is not known, as it comes.
        expect(roundLabel(round)).toBe(expected);
    });
});

describe('playersBySlot', () => {
    it('puts each player in a slot of his position', () => {
        // Expected: the 11 slots filled, in the order the players come.
        const slots = playersBySlot('4-3-3', IDEAL_PLAYERS);

        expect(slots.size).toBe(11);
        expect(slots.get('GK1')?.externalPlayerId).toBe(1);
        expect(slots.get('DEF4')?.externalPlayerId).toBe(5);
        expect(slots.get('FWD3')?.externalPlayerId).toBe(11);
    });

    it('leaves out the players that do not fit and the slots without player', () => {
        // Expected: with 2 goalkeepers and nobody else, only the first one.
        const [goalkeeper] = IDEAL_PLAYERS;

        const slots = playersBySlot('4-3-3', [goalkeeper, {...goalkeeper, externalPlayerId: 99}]);

        expect([...slots.values()]).toEqual([goalkeeper]);
    });
});

describe('matches of the next matchday', () => {
    it('groups the matches by day in Spanish time', () => {
        // Expected: a match at 23:30 UTC on Friday belongs to Saturday in Madrid.
        const late = fixture('2025-12-19T23:30:00.000Z', 'A', 'B');

        const days = matchesByDay([NEXT_MATCHES[0], late, NEXT_MATCHES[2]]);

        expect(days).toEqual([
            {day: 'viernes 19 de diciembre', matches: [NEXT_MATCHES[0]]},
            {day: 'sábado 20 de diciembre', matches: [late, NEXT_MATCHES[2]]}
        ]);
    });

    it('counts the matches of each competition', () => {
        // Expected: 2 of La Liga (1) and 1 of the Premier League (2).
        expect([...matchesByCompetition(NEXT_MATCHES)]).toEqual([[1, 2], [2, 1]]);
    });

    it('summarizes them in singular and plural', () => {
        // Expected: both words agree with their number.
        expect(matchesSummary(NEXT_MATCHES)).toBe('3 partidos en 2 competiciones');
        expect(matchesSummary([NEXT_MATCHES[0]])).toBe('1 partido en 1 competición');
    });
});
