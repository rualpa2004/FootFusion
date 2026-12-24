import { describe, expect, it } from 'vitest';
import {
    formatDate,
    formatEuros,
    formatMatchdayTime,
    formatMillions,
    formatMonthYear,
    formatNumber,
    formatPositionLabel,
    formatClockTime,
    formatPoints,
    formatPointsDelta,
    formatReward,
    formatRank,
    formatSignedPoints,
    formatDayRange,
    formatLongDay,
    timeRemaining,
    maskEmail
} from '../../../src/utils/format';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
// Fixed "now" so results never depend on the real clock.
const NOW = new Date('2026-10-09T12:00:00Z').getTime();

describe('timeRemaining', () => {
    it('splits the time left into days, hours and minutes', () => {
        // Expected: 1 day, 14 hours and 42 minutes.
        const deadline = new Date(NOW + DAY + 14 * HOUR + 42 * MINUTE).toISOString();

        expect(timeRemaining(deadline, NOW)).toEqual({days: 1, hours: 14, minutes: 42});
    });

    it('ignores the seconds left over after the last full minute', () => {
        // Expected: 5 minutes (incomplete minutes are not rounded up).
        const deadline = new Date(NOW + 5 * MINUTE + 59_000).toISOString();

        expect(timeRemaining(deadline, NOW)).toEqual({days: 0, hours: 0, minutes: 5});
    });

    it('still has time left in the last minute', () => {
        // Expected: zeros, but not null, because the date has not passed yet.
        const deadline = new Date(NOW + 30_000).toISOString();

        expect(timeRemaining(deadline, NOW)).toEqual({days: 0, hours: 0, minutes: 0});
    });

    it('returns null once the date has passed', () => {
        // Expected: null, both at the exact moment and 2 hours later.
        expect(timeRemaining(new Date(NOW).toISOString(), NOW)).toBeNull();
        expect(timeRemaining(new Date(NOW - 2 * HOUR).toISOString(), NOW)).toBeNull();
    });
});

describe('formatLongDay', () => {
    it('writes the day in Spanish time', () => {
        // Expected: 23:30 UTC on the 18th is already the 19th in Madrid.
        expect(formatLongDay('2025-12-18T23:30:00.000Z')).toBe('viernes 19 de diciembre');
    });
});

describe('formatDayRange', () => {
    it('names the month once when both days share it', () => {
        // Expected: the month only at the end.
        expect(formatDayRange('2025-12-19T20:00:00.000Z', '2025-12-22T20:00:00.000Z')).toBe('del viernes 19 al lunes 22 de diciembre');
    });

    it('names both months when they are different', () => {
        // Expected: each day with its month.
        expect(formatDayRange('2025-12-30T20:00:00.000Z', '2026-01-04T20:00:00.000Z')).toBe('del martes 30 de diciembre al domingo 4 de enero');
    });

    it('writes a single day when they are the same', () => {
        // Expected: "el" and only one day.
        expect(formatDayRange('2025-12-09T17:00:00.000Z', '2025-12-09T20:00:00.000Z')).toBe('el martes 9 de diciembre');
    });
});

describe('maskEmail', () => {
    it('keeps only the first and last characters before the @', () => {
        // Expected: "r***4@gmail.com".
        expect(maskEmail('rualpa2004@gmail.com')).toBe('r***4@gmail.com');
    });

    it('keeps the whole domain', () => {
        // Expected: only the part before the @ is hidden.
        expect(maskEmail('apex.manager@example.co.uk')).toBe('a***r@example.co.uk');
    });

    it('does not repeat the character when the part before the @ has only one', () => {
        // Expected: "a***@example.com".
        expect(maskEmail('a@example.com')).toBe('a***@example.com');
    });

    it('returns the text unchanged when it is not an email', () => {
        // Expected: the same text (nothing to mask).
        expect(maskEmail('not-an-email')).toBe('not-an-email');
    });
});

describe('formatClockTime', () => {
    it('shows the hour and minute in Spanish time', () => {
        // Expected: 19:42 UTC in winter is "20:42" in Madrid.
        expect(formatClockTime('2026-12-16T19:42:00Z')).toBe('20:42');
    });
});

describe('formatReward', () => {
    it('shows the money earned with a plus sign', () => {
        // Expected: "+4,1 M€".
        expect(formatReward(4_100_000)).toBe('+4,1 M€');
    });

    it('shows a matchday without money as 0 €', () => {
        // Expected: "0 €", without a plus sign.
        expect(formatReward(0)).toBe('0 €');
    });
});

describe('formatPoints', () => {
    it('writes the negative points with the real minus sign', () => {
        // Expected: "−2", "0" and "6".
        expect([formatPoints(-2), formatPoints(0), formatPoints(6)]).toEqual(['−2', '0', '6']);
    });
});

describe('formatPointsDelta', () => {
    it.each([
        [23, '+23'],
        [0, '+0'],
        [-2, '−2']
    ])('formats %i as %s', (value, expected) => {
        // Expected: always with its sign, the negative one with the real minus sign.
        expect(formatPointsDelta(value)).toBe(expected);
    });
});

describe('formatPositionLabel', () => {
    it.each([
        ['GK', 'POR'],
        ['DEF', 'DEF'],
        ['MID', 'MED'],
        ['FWD', 'DEL']
    ] as const)('translates %s into %s', (position, label) => {
        // Expected: its Spanish abbreviation shown in the UI.
        expect(formatPositionLabel(position)).toBe(label);
    });
});

describe('formatNumber', () => {
    it('uses the Spanish thousands separator for five-digit numbers', () => {
        // Expected: "12.345" (dot as thousands separator, es-ES format).
        expect(formatNumber(12345)).toBe('12.345');
    });

    it('does not group four-digit numbers, following the es-ES convention', () => {
        // Expected: "1524" (the Spanish locale only groups from five digits on).
        expect(formatNumber(1524)).toBe('1524');
    });
});

describe('formatEuros', () => {
    it('always groups the thousands, also with four digits', () => {
        // Expected: "100.000.000 €" and "1.500 €".
        expect(formatEuros(100_000_000)).toBe('100.000.000 €');
        expect(formatEuros(1500)).toBe('1.500 €');
    });
});

describe('formatMillions', () => {
    it('shows millions with up to two decimals', () => {
        // Expected: "14 M€", "12,5 M€" and "16,25 M€".
        expect(formatMillions(14_000_000)).toBe('14 M€');
        expect(formatMillions(12_500_000)).toBe('12,5 M€');
        expect(formatMillions(16_250_000)).toBe('16,25 M€');
    });
});

describe('formatSignedPoints', () => {
    it('adds the sign to positive and negative points', () => {
        // Expected: "+3" and "−2" (minus sign, not a hyphen).
        expect(formatSignedPoints(3)).toBe('+3');
        expect(formatSignedPoints(-2)).toBe('−2');
    });
});

describe('formatDate', () => {
    it('formats a date as dd/mm/yyyy', () => {
        // Expected: "11/11/2026".
        expect(formatDate('2026-11-11T10:00:00.000Z')).toBe('11/11/2026');
    });
});

describe('formatMonthYear', () => {
    it('writes the month in words and the year', () => {
        // Expected: "septiembre de 2026" (the sign-up date of the profile).
        expect(formatMonthYear('2026-09-15T10:00:00.000Z')).toBe('septiembre de 2026');
    });
});

describe('formatMatchdayTime', () => {
    it('shows the weekday, the date and the time in Spanish time', () => {
        // Expected: 17:45 UTC on Tuesday 25/11/2025 is 18:45 in Madrid (winter, UTC+1).
        expect(formatMatchdayTime('2025-11-25T17:45:00.000Z')).toBe('martes 25/11 a las 18:45');
    });

    it('uses the summer offset of Madrid', () => {
        // Expected: 12:00 UTC on Saturday 23/08/2025 is 14:00 in Madrid (summer, UTC+2).
        expect(formatMatchdayTime('2025-08-23T12:00:00.000Z')).toBe('sábado 23/08 a las 14:00');
    });
});

describe('formatRank', () => {
    it('adds the ordinal mark', () => {
        // Expected: "2.º".
        expect(formatRank(2)).toBe('2.º');
    });
});
