import type { Fixture, PublicPlayer, PublicStats, TeamOfTheMatchdayPlayer } from '../../src/services/public.service';

// Sample response of GET /public/stats shared by the tests of the public pages.

export const LA_LIGA = {id: 1, name: 'La Liga'};
export const PREMIER = {id: 2, name: 'Premier League'};
export const CHAMPIONS = {id: 3, name: 'Champions League'};

export function publicPlayer(externalPlayerId: number, overrides: Partial<PublicPlayer> = {}): PublicPlayer {
    return {
        externalPlayerId,
        name: `Player ${externalPlayerId}`,
        positionGroup: 'FWD',
        teamName: 'Real Madrid',
        competitionId: LA_LIGA.id,
        competitionName: LA_LIGA.name,
        ...overrides
    };
}

export function fixture(date: string, home: string, away: string, overrides: Partial<Fixture> = {}): Fixture {
    return {
        date,
        competitionId: LA_LIGA.id,
        competitionName: LA_LIGA.name,
        round: 'Regular Season - 17',
        home: {name: home},
        away: {name: away},
        ...overrides
    };
}

/** Best eleven in a 4-3-3 with 10 points each (players 1-11: goalkeeper, defenders, midfielders and forwards). */
export const IDEAL_PLAYERS: TeamOfTheMatchdayPlayer[] = (['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD'] as const)
    .map((positionGroup, index) => ({...publicPlayer(index + 1, {positionGroup}), points: 10}));

/** Two matches on Friday 19 (Madrid time) and one on Saturday 20. The first one locks the lineups. */
export const NEXT_MATCHES = [
    fixture('2025-12-19T20:00:00.000Z', 'Valencia', 'Mallorca'),
    fixture('2025-12-19T20:15:00.000Z', 'Arsenal', 'Everton', {competitionId: PREMIER.id, competitionName: PREMIER.name}),
    fixture('2025-12-20T17:30:00.000Z', 'Real Madrid', 'Sevilla')
];

export const PUBLIC_STATS: PublicStats = {
    generatedAt: '2026-12-21T10:00:00.000Z',
    clockOffsetMs: 365 * 24 * 60 * 60 * 1000,
    competitionId: null,
    competitions: [CHAMPIONS, LA_LIGA, PREMIER],
    counters: {managers: 1200, leagues: 1, teams: 5, competitions: 6, matchesWithStats: 1940},
    formPlayers: {
        matchdays: [14, 15, 16],
        players: [{...publicPlayer(50, {name: 'Mbappé'}), pointsByMatchday: [12, 0, 20], total: 32}]
    },
    teamOfTheMatchday: {matchday: 16, formation: '4-3-3', total: 110, players: IDEAL_PLAYERS},
    nextMatchday: {number: 17, locksAt: NEXT_MATCHES[0].date, endsAt: '2025-12-22T23:00:00.000Z', matches: NEXT_MATCHES},
    leaders: {
        goals: [{...publicPlayer(50, {name: 'Mbappé'}), value: 18}],
        assists: [{...publicPlayer(60, {name: 'Yamal'}), value: 9}]
    },
    records: {
        bestTeamMatchday: 96,
        bestPlayerMatchday: {points: 24, externalPlayerId: 50, name: 'Mbappé', matchday: 9},
        bestCaptainMatchday: {points: 36, externalPlayerId: 50, name: 'Mbappé', matchday: 9},
        mostPicked: {externalPlayerId: 60, name: 'Yamal', matchday: 16, percentage: 75}
    }
};
