// Rules to show the public stats. Pure functions, so the pages only render their result.
import type { Formation } from "../config/lineup.constants";
import type { PositionGroup } from "../config/league.constants";
import type { Fixture, TeamOfTheMatchdayPlayer } from "../services/public.service";
import { formatLongDay } from "./format";
import { positionSlots } from "./lineup";

const POSITIONS: readonly PositionGroup[] = ['GK', 'DEF', 'MID', 'FWD'];

// Knockout rounds of the Champions League, as the data provider names them
const KNOCKOUT_ROUNDS: Record<string, string> = {
    'Round of 32': 'Playoffs',
    'Round of 16': 'Octavos',
    'Quarter-finals': 'Cuartos',
    'Semi-finals': 'Semifinales',
    'Final': 'Final'
};

// Official round of a match: "Regular Season - 17" -> "J17", "Quarter-finals" -> "Cuartos".
export function roundLabel(round: string | null): string | null {
    if (round === null) return null;
    const matchday = / - (\d+)$/.exec(round);
    return matchday ? `J${matchday[1]}` : KNOCKOUT_ROUNDS[round] ?? round;
}

// Slot of the pitch of each player: the ones of a position fill its slots in the order they come.
export function playersBySlot(formation: Formation, players: TeamOfTheMatchdayPlayer[]): Map<string, TeamOfTheMatchdayPlayer> {
    return new Map(POSITIONS.flatMap((position) => {
        const slots = positionSlots(formation, position);
        return players
            .filter((player) => player.positionGroup === position)
            .slice(0, slots.length)
            .map((player, index): [string, TeamOfTheMatchdayPlayer] => [slots[index], player]);
    }));
}

export interface MatchDay {
    day: string;
    matches: Fixture[];
}

// Matches grouped by day in Spanish time. They come sorted by date, so the days are too.
export function matchesByDay(matches: Fixture[]): MatchDay[] {
    const days = new Map<string, Fixture[]>();
    for (const match of matches) {
        const day = formatLongDay(match.date);
        days.set(day, [...(days.get(day) ?? []), match]);
    }
    return [...days].map(([day, dayMatches]) => ({day, matches: dayMatches}));
}

// Number of matches of each competition (the ones without matches are not in the map).
export function matchesByCompetition(matches: Fixture[]): Map<number, number> {
    const counts = new Map<number, number>();
    for (const {competitionId} of matches) {
        counts.set(competitionId, (counts.get(competitionId) ?? 0) + 1);
    }
    return counts;
}

export function matchesSummary(matches: Fixture[]): string {
    const competitions = matchesByCompetition(matches).size;
    return `${matches.length} ${matches.length === 1 ? 'partido' : 'partidos'} en ${competitions} ${competitions === 1 ? 'competición' : 'competiciones'}`;
}
