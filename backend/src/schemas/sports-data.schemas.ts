//Needed to read from MongoDB collections
import {Prop, Schema, SchemaFactory} from "@nestjs/mongoose";

@Schema({collection: 'competitions'})
export class SportsCompetition {
    @Prop() external_id!: number;       // Highlightly id
    @Prop() name!: string;
    @Prop() logo?: string;
    @Prop() country_name?: string;
}

@Schema({collection: 'teams'})
export class SportsTeam {
    @Prop() external_id!: number;       // football-data.org id
    @Prop() name!: string;
    @Prop() logo?: string;
    @Prop({type: [Number]}) competition_ids!: number[];
}

@Schema({collection: 'players'})
export class SportsPlayer {
    @Prop() external_id!: number;       // football-data.org id (negative for players created from a box-score)
    @Prop() name!: string;
    @Prop() photo?: string;
    @Prop() team_id?: number;
    @Prop() position_group?: string;
    @Prop() market_value?: number;
}

// Match written by the ETL. Its date and competition build the matchday calendar; stats_synced says whether the stats
// of its players are already loaded (a matchday is not closed until they are).
@Schema({collection: 'matches'})
export class SportsMatch {
    @Prop() external_id!: number;
    @Prop() date!: string;              // ISO date of the kick-off (UTC)
    @Prop() competition_id!: number;
    @Prop() round?: string;             // e.g. "Regular Season - 12"
    @Prop() stats_synced?: boolean;
    @Prop() home_team_id?: number;      // Team external_id (null when the ETL could not link the team)
    @Prop() away_team_id?: number;
}

// Stats of a player in a match (box-score and events), written by the ETL
@Schema({collection: 'player_match_stats'})
export class SportsPlayerMatchStats {
    @Prop() player_id!: number;         // Player external_id
    @Prop() match_id!: number;          // Match external_id
    @Prop() team_id?: number;           // Team the player played the match for
    @Prop() minutes_played?: number;
    @Prop() goals?: number;
    @Prop() assists?: number;
    @Prop() yellow_cards?: number;
    @Prop() red_cards?: number;
    @Prop() own_goals?: number;
    @Prop() penalties_missed?: number;
    @Prop() shots_on_target?: number;
    @Prop() key_passes?: number;
    @Prop() saves?: number;
    @Prop() successful_dribbles?: number;
    @Prop() duels_won?: number;
    @Prop() fouls_committed?: number;
    @Prop() goals_conceded_on_pitch?: number;
}

// Table of a domestic league after one of its matchdays (football-data), written by the ETL
@Schema({collection: 'standings'})
export class SportsStanding {
    @Prop() competition_id!: number;
    @Prop() season!: number;
    @Prop() matchday!: number;
    @Prop({type: [Object]}) table!: {position: number; team_id: number}[];
}

export const SportsCompetitionSchema = SchemaFactory.createForClass(SportsCompetition);
export const SportsTeamSchema = SchemaFactory.createForClass(SportsTeam);
export const SportsPlayerSchema = SchemaFactory.createForClass(SportsPlayer);
export const SportsMatchSchema = SchemaFactory.createForClass(SportsMatch);
export const SportsPlayerMatchStatsSchema = SchemaFactory.createForClass(SportsPlayerMatchStats);
export const SportsStandingSchema = SchemaFactory.createForClass(SportsStanding);
