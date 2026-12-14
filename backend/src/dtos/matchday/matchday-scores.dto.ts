import { MatchdayDTO } from "../team/lineup-response.dto";
import { PlayerCardData } from "../../repositories/sports-data.repository";

export type ZoneValue = 'RELEGATION' | 'CHAMPIONS';

// A starter of a team on a matchday with his points. basePoints: his average without multipliers; points: with the
// final matchdays multiplier (zone) and the captain.
export class StarterScoreDTO {
    slot: string;
    playerPropertyId: number;
    externalPlayerId: number;
    name: string;
    photo?: string;
    positionGroup?: string;
    teamName?: string;
    teamLogo?: string;
    basePoints: number;
    points: number;
    matchesPlayed: number;
    captain: boolean;
    zone: ZoneValue | null;

    constructor(starter: Omit<StarterScoreDTO, 'name' | 'photo' | 'positionGroup' | 'teamName' | 'teamLogo'>, card?: PlayerCardData) {
        this.slot = starter.slot;
        this.playerPropertyId = starter.playerPropertyId;
        this.externalPlayerId = starter.externalPlayerId;
        this.name = card?.name ?? '';
        this.photo = card?.photo;
        this.positionGroup = card?.positionGroup;
        this.teamName = card?.teamName;
        this.teamLogo = card?.teamLogo;
        this.basePoints = starter.basePoints;
        this.points = starter.points;
        this.matchesPlayed = starter.matchesPlayed;
        this.captain = starter.captain;
        this.zone = starter.zone;
    }
}

// Result of a team on a matchday. complete: false when the lineup had less than 11 starters (it scores 0).
// reward: money earned, only when the matchday is closed (final).
export class TeamMatchdayScoreDTO {
    teamId: number;
    teamName: string;
    userId: number;
    userName: string;
    formation: string;
    complete: boolean;
    points: number;
    reward: number | null;
    starters: StarterScoreDTO[];
}

// Points of the teams of a league on a matchday, ordered by points. final: the matchday is closed and its points will
// not change; otherwise they are provisional (matchday being played or waiting for its stats). matchdays: the ones the
// league can show, for the matchday selector.
export class MatchdayScoresDTO {
    matchday: MatchdayDTO;
    final: boolean;
    teams: TeamMatchdayScoreDTO[];
    matchdays: MatchdayDTO[];
}
