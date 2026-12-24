import type { PositionGroup } from "../config/league.constants";
import { publicRequest } from "./api.client";

// Every matchday number belongs to the calendar of all the competitions.

export interface PublicCompetition {
    id: number;
    name: string;
    logo?: string;
}

export interface PublicCounters {
    managers: number;
    leagues: number;
    teams: number;
    competitions: number;
    matchesWithStats: number;
}

export interface PublicPlayer {
    externalPlayerId: number;
    name: string;
    photo?: string;
    positionGroup?: PositionGroup;
    teamName?: string;
    teamLogo?: string;
    competitionId: number | null;
    competitionName: string | null;
}

export interface FormPlayer extends PublicPlayer {
    pointsByMatchday: number[];     //In the order of FormPlayers.matchdays
    total: number;
}

export interface FormPlayers {
    matchdays: number[];
    players: FormPlayer[];
}

export interface TeamOfTheMatchdayPlayer extends PublicPlayer {
    points: number;
}

export interface TeamOfTheMatchday {
    matchday: number;
    formation: string;
    total: number;
    players: TeamOfTheMatchdayPlayer[];
}

export interface FixtureTeam {
    name: string;
    logo?: string;
}

export interface Fixture {
    date: string;
    competitionId: number;
    competitionName: string | null;
    round: string | null;
    home: FixtureTeam | null;       //null: the team is not known yet
    away: FixtureTeam | null;
}

export interface NextMatchday {
    number: number;
    locksAt: string;
    endsAt: string;
    matches: Fixture[];             //All of them, whatever the filter
}

export interface Leader extends PublicPlayer {
    value: number;
}

export interface PlayerRecord {
    points: number;
    externalPlayerId: number;
    name: string;
    matchday: number | null;
}

export interface MostPicked {
    externalPlayerId: number;
    name: string;
    matchday: number | null;
    percentage: number;             //Of the leagues that closed some matchday
}

export interface PublicRecords {
    bestTeamMatchday: number | null;
    bestPlayerMatchday: PlayerRecord | null;
    bestCaptainMatchday: PlayerRecord | null;
    mostPicked: MostPicked | null;
}

// formPlayers, teamOfTheMatchday and leaders depend on the competition; the rest is always global.
export interface PublicStats {
    generatedAt: string;
    /** How far back the clock of the game is from the real one. Without it there is no countdown, only the date. */
    clockOffsetMs?: number;
    competitionId: number | null;
    competitions: PublicCompetition[];
    counters: PublicCounters;
    formPlayers: FormPlayers;
    teamOfTheMatchday: TeamOfTheMatchday | null;
    nextMatchday: NextMatchday | null;
    leaders: {goals: Leader[]; assists: Leader[]};
    records: PublicRecords;
}

/** Stats of the public page, of every competition or only one. */
export function getPublicStats(competitionId?: number): Promise<PublicStats> {
    return publicRequest<PublicStats>(competitionId === undefined ? '/public/stats' : `/public/stats?competition=${competitionId}`);
}
