import type { PositionGroup } from "../config/league.constants";

const numberFormatter = new Intl.NumberFormat('es-ES');
// Spanish formatting skips the separator in 4-digit numbers ("1000"); amounts of money always use it.
const groupedNumberFormatter = new Intl.NumberFormat('es-ES', {useGrouping: 'always'});
const millionsFormatter = new Intl.NumberFormat('es-ES', {maximumFractionDigits: 2});
const dateFormatter = new Intl.DateTimeFormat('es-ES', {day: '2-digit', month: '2-digit', year: 'numeric'});
const monthYearFormatter = new Intl.DateTimeFormat('es-ES', {month: 'long', year: 'numeric'});

const MATCHDAY_TIME_ZONE = 'Europe/Madrid';
const weekdayFormatter = new Intl.DateTimeFormat('es-ES', {weekday: 'long', timeZone: MATCHDAY_TIME_ZONE});

const dayMonthFormatter = new Intl.DateTimeFormat('es-ES', {day: 'numeric', month: 'numeric', timeZone: MATCHDAY_TIME_ZONE});
const longDayFormatter = new Intl.DateTimeFormat('es-ES', {weekday: 'long', day: 'numeric', month: 'long', timeZone: MATCHDAY_TIME_ZONE});
const timeFormatter = new Intl.DateTimeFormat('es-ES', {hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: MATCHDAY_TIME_ZONE});

const POSITION_LABELS: Record<PositionGroup, string> = {
    GK: 'POR',
    DEF: 'DEF',
    MID: 'MED',
    FWD: 'DEL'
};

export function formatNumber(value: number): string {
    return numberFormatter.format(value);
}

/** Whole euros with thousands separator: 100000000 -> "100.000.000 €". */
export function formatEuros(value: number): string {
    return `${groupedNumberFormatter.format(value)} €`;
}

/** Euros in millions with up to two decimals: 12500000 -> "12,5 M€". */
export function formatMillions(value: number): string {
    return `${millionsFormatter.format(value / 1_000_000)} M€`;
}

/** Signed points of a scoring setting: 4 -> "+4", -2 -> "−2". */
export function formatSignedPoints(value: number): string {
    return value > 0 ? `+${value}` : `−${Math.abs(value)}`;
}

/** Date as dd/mm/yyyy. */
export function formatDate(isoDate: string): string {
    return dateFormatter.format(new Date(isoDate));
}

/** Month and year in words: "septiembre de 2026". */
export function formatMonthYear(isoDate: string): string {
    return monthYearFormatter.format(new Date(isoDate));
}

/** Day and time of a matchday event in Spanish time: "sábado 22/11 a las 14:00". */
export function formatMatchdayTime(isoDate: string): string {
    const date = new Date(isoDate);
    const parts = Object.fromEntries(dayMonthFormatter.formatToParts(date).map((part) => [part.type, part.value]));
    const dayMonth = `${parts.day.padStart(2, '0')}/${parts.month.padStart(2, '0')}`;
    return `${weekdayFormatter.format(date)} ${dayMonth} a las ${timeFormatter.format(date)}`;
}

function longDayParts(isoDate: string): {weekday: string; day: string; month: string} {
    const parts = Object.fromEntries(longDayFormatter.formatToParts(new Date(isoDate)).map((part) => [part.type, part.value]));
    return {weekday: parts.weekday, day: parts.day, month: parts.month};
}

// Day in words, in Spanish time: "viernes 19 de diciembre".
export function formatLongDay(isoDate: string): string {
    const {weekday, day, month} = longDayParts(isoDate);
    return `${weekday} ${day} de ${month}`;
}

// Days between two dates
export function formatDayRange(from: string, to: string): string {
    if (formatLongDay(from) === formatLongDay(to)) return `el ${formatLongDay(from)}`;
    const start = longDayParts(from);
    const startText = start.month === longDayParts(to).month ? `${start.weekday} ${start.day}` : formatLongDay(from);
    return `del ${startText} al ${formatLongDay(to)}`;
}

export function formatRank(position: number): string {
    return `${position}.º`;
}

export function formatPositionLabel(position: PositionGroup): string {
    return POSITION_LABELS[position];
}

/** Hour and minute in Spanish time, for "Actualizado a las 21:42". */
export function formatClockTime(isoDate: string): string {
    return timeFormatter.format(new Date(isoDate));
}

/** Money earned in a matchday: 4100000 -> "+4,1 M€"; nothing earned -> "0 €". */
export function formatReward(value: number): string {
    return value > 0 ? `+${formatMillions(value)}` : '0 €';
}

/** Points of a player or a team, with the real minus sign: -2 -> "−2", 6 -> "6". */
export function formatPoints(points: number): string {
    return points < 0 ? `−${Math.abs(points)}` : String(points);
}

/** Points with their sign for the provisional part of a total: 23 -> "+23", -2 -> "−2". */
export function formatPointsDelta(value: number): string {
    return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

export interface TimeRemaining {
    days: number;
    hours: number;
    minutes: number;
}

/** Whole days, hours and minutes left until `isoDate`; null once it has passed. */
export function timeRemaining(isoDate: string, now: number): TimeRemaining | null {
    const remainingMs = new Date(isoDate).getTime() - now;
    if (remainingMs <= 0) return null;
    const totalMinutes = Math.floor(remainingMs / 60_000);
    return {
        days: Math.floor(totalMinutes / (60 * 24)),
        hours: Math.floor((totalMinutes % (60 * 24)) / 60),
        minutes: totalMinutes % 60
    };
}

/**
 * Hides most of the part before the "@" so the address can be shown in notices without exposing it:
 * keeps its first and last characters ("pepe@gmail.com" -> "p***e@gmail.com").
 */
export function maskEmail(email: string): string {
    const atIndex = email.lastIndexOf('@');
    if (atIndex <= 0) {
        return email;
    }

    const localPart = email.slice(0, atIndex);
    const lastCharacter = localPart.length > 1 ? localPart.at(-1) : '';
    return `${localPart[0]}***${lastCharacter}${email.slice(atIndex)}`;
}
