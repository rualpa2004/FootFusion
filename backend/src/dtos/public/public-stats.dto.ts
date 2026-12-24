// Every matchday number belongs to the global calendar (the weeks with matches of any of the competitions),
// so the whole page uses the same numbering whatever the competition filter. There is no user name,
// email or fantasy team name: only counts and football players, whose data is already public.

// Competition of the filter (the page has no other public way to get them)
export class PublicCompetitionDTO {
    id: number;
    name: string;
    logo?: string;
}

export class PublicCountersDTO {
    managers: number;
    leagues: number;
    teams: number;
    competitions: number;
    matchesWithStats: number;
}

// Football player shown on the page. competitionId: the competition chosen in the filter or, with all of them, the
// domestic league of his team.
export class PublicPlayerDTO {
    externalPlayerId: number;
    name: string;
    photo?: string;
    positionGroup?: string;
    teamName?: string;
    teamLogo?: string;
    competitionId: number | null;
    competitionName: string | null;
}

// pointsByMatchday follows the order of `matchdays` (0 when he did not play that matchday)
export class FormPlayerDTO extends PublicPlayerDTO {
    pointsByMatchday: number[];
    total: number;
}

export class FormPlayersDTO {
    matchdays: number[];
    players: FormPlayerDTO[];
}

export class TeamOfTheMatchdayPlayerDTO extends PublicPlayerDTO {
    points: number;
}

// Best 4-3-3 of the last closed matchday, goalkeeper first and then defenders, midfielders and forwards
export class TeamOfTheMatchdayDTO {
    matchday: number;
    formation: string;
    total: number;
    players: TeamOfTheMatchdayPlayerDTO[];
}

export class FixtureTeamDTO {
    name: string;
    logo?: string;
}

// home / away are null when the ETL could not link the team
export class FixtureDTO {
    date: Date;
    competitionId: number;
    competitionName: string | null;
    round: string | null;
    home: FixtureTeamDTO | null;
    away: FixtureTeamDTO | null;
}

// All its matches, whatever the competition filter, so the next matchday page can filter them in the browser
export class NextMatchdayDTO {
    number: number;
    locksAt: Date;
    endsAt: Date;
    matches: FixtureDTO[];
}

export class LeaderDTO extends PublicPlayerDTO {
    value: number;
}

export class LeadersDTO {
    goals: LeaderDTO[];
    assists: LeaderDTO[];
}

// matchday: global number of the week of the record (null when it can not be placed in the global calendar)
export class PlayerRecordDTO {
    points: number;
    externalPlayerId: number;
    name: string;
    matchday: number | null;
}

// Starter in the most leagues on their last closed matchday, as a percentage of the leagues that closed some matchday (a
// player belongs to one team of each league, so a percentage of the teams would always be low).
// matchday: the most recent of those matchdays.
export class MostPickedDTO {
    externalPlayerId: number;
    name: string;
    matchday: number | null;
    percentage: number;
}

export class RecordsDTO {
    bestTeamMatchday: number | null;
    bestPlayerMatchday: PlayerRecordDTO | null;
    bestCaptainMatchday: PlayerRecordDTO | null;
    mostPicked: MostPickedDTO | null;
}

// formPlayers, teamOfTheMatchday and leaders depend on the competition filter; the rest is always global.
// clockOffsetMs: how far back the game is from the real date, for the countdown of the browser. It is the offset and not
// the current date of the game because that would be up to 10 minutes old in a cached response.
export class PublicStatsDTO {
    generatedAt: Date;
    clockOffsetMs: number;
    competitionId: number | null;
    competitions: PublicCompetitionDTO[];
    counters: PublicCountersDTO;
    formPlayers: FormPlayersDTO;
    teamOfTheMatchday: TeamOfTheMatchdayDTO | null;
    nextMatchday: NextMatchdayDTO | null;
    leaders: LeadersDTO;
    records: RecordsDTO;
}
