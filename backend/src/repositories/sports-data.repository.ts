import {Injectable} from "@nestjs/common";
import {InjectModel} from "@nestjs/mongoose";
import {Model} from "mongoose";
import {
    SportsCompetition, SportsMatch, SportsPlayer, SportsPlayerMatchStats, SportsStanding, SportsTeam
} from "../schemas/sports-data.schemas";
import {MatchStats} from "../services/scoring/position-scoring.strategy";
import {POSITION_GROUPS, PositionGroup} from "../config/league.constants";

export interface CompetitionData {
    id: number;
    name: string;
    logo?: string;
    countryName?: string;
}

export interface EligiblePlayer {
    externalPlayerId: number;
    positionGroup: PositionGroup;
    marketValue: number;
}

// Match of a matchday, needed to score it
export interface MatchData {
    externalId: number;
    date: Date;
    competitionId: number;
    statsSynced: boolean;
}

// Position of each team in a domestic league table (team external_id -> position) and the number of teams
export interface TablePositions {
    positions: Map<number, number>;
    size: number;
}

export interface PlayerCardData {
    externalPlayerId: number;
    name: string;
    photo?: string;
    positionGroup?: string;
    teamName?: string;
    teamLogo?: string;
    teamCompetitionIds?: number[];      // Competitions of his team
}

// Match of the calendar with its teams (team external_ids, null when the ETL could not link them)
export interface FixtureData {
    date: Date;
    competitionId: number;
    round: string | null;
    homeTeamId: number | null;
    awayTeamId: number | null;
}

export interface TeamData {
    name: string;
    logo?: string;
}

// Goals and assists of a player added up over some matches
export interface SeasonTotals {
    playerId: number;
    goals: number;
    assists: number;
}

@Injectable()
export class SportsDataRepository {

    constructor(
        @InjectModel(SportsCompetition.name) private readonly competitionModel: Model<SportsCompetition>,
        @InjectModel(SportsTeam.name) private readonly teamModel: Model<SportsTeam>,
        @InjectModel(SportsPlayer.name) private readonly playerModel: Model<SportsPlayer>,
        @InjectModel(SportsMatch.name) private readonly matchModel: Model<SportsMatch>,
        @InjectModel(SportsPlayerMatchStats.name) private readonly statsModel: Model<SportsPlayerMatchStats>,
        @InjectModel(SportsStanding.name) private readonly standingModel: Model<SportsStanding>
    ) {}

    async findCompetitions(): Promise<CompetitionData[]> {
        const competitions = await this.competitionModel.find().sort({name: 1}).lean();
        return competitions.map((competition) => ({
            id: competition.external_id,
            name: competition.name,
            logo: competition.logo,
            countryName: competition.country_name
        }));
    }

    async findCompetitionsByIds(ids: number[]): Promise<CompetitionData[]> {
        const competitions = await this.competitionModel.find({external_id: {$in: ids}}).lean();
        return competitions.map((competition) => ({
            id: competition.external_id,
            name: competition.name,
            logo: competition.logo,
            countryName: competition.country_name
        }));
    }

    async findEligiblePlayers(competitionIds: number[]): Promise<EligiblePlayer[]> {
        const teams = await this.teamModel.find({competition_ids: {$in: competitionIds}}, {external_id: 1}).lean();
        const players = await this.playerModel.find({
            team_id: {$in: teams.map((team) => team.external_id)},
            position_group: {$in: POSITION_GROUPS},
            market_value: {$ne: null}
        }, {external_id: 1, position_group: 1, market_value: 1}).lean();

        return players.map((player) => ({
            externalPlayerId: player.external_id,
            positionGroup: player.position_group as PositionGroup,
            marketValue: player.market_value!
        }));
    }

    async findPositionGroups(externalPlayerIds: number[]): Promise<Map<number, PositionGroup>> {
        const players = await this.playerModel.find(
            {external_id: {$in: externalPlayerIds}, position_group: {$in: POSITION_GROUPS}},
            {external_id: 1, position_group: 1}
        ).lean();
        return new Map(players.map((player) => [player.external_id, player.position_group as PositionGroup]));
    }

    // Data shown on the player cards (name, photo, position and team)
    async findPlayerCards(externalPlayerIds: number[]): Promise<Map<number, PlayerCardData>> {
        const players = await this.playerModel.find({external_id: {$in: externalPlayerIds}}).lean();
        const teamIds = [...new Set(players.map((player) => player.team_id).filter((id) => id != null))];
        const teams = await this.teamModel.find({external_id: {$in: teamIds}}).lean();
        const teamsById = new Map(teams.map((team) => [team.external_id, team]));

        return new Map(players.map((player) => {
            const team = player.team_id != null ? teamsById.get(player.team_id) : undefined;
            return [player.external_id, {
                externalPlayerId: player.external_id,
                name: player.name,
                photo: player.photo ?? undefined,
                positionGroup: player.position_group ?? undefined,
                teamName: team?.name,
                teamLogo: team?.logo ?? undefined,
                teamCompetitionIds: team?.competition_ids ?? []
            }];
        }));
    }

    // Kick-off dates of every match of the competitions (needed to build the matchday calendar)
    async findMatchDates(competitionIds: number[]): Promise<Date[]> {
        const matches = await this.matchModel.find({competition_id: {$in: competitionIds}}, {date: 1}).lean();
        return matches
            .map((match) => new Date(match.date))
            .filter((date) => !Number.isNaN(date.getTime()));
    }

    // Matches of the competitions with the kick-off in [from, to). The dates are ISO strings in UTC, so they can be
    // compared as text.
    async findMatchesBetween(competitionIds: number[], from: Date, to: Date): Promise<MatchData[]> {
        const matches = await this.matchModel.find(
            {competition_id: {$in: competitionIds}, date: {$gte: from.toISOString(), $lt: to.toISOString()}},
            {external_id: 1, date: 1, competition_id: 1, stats_synced: 1}
        ).lean();       //To transform from Mongo document to plain object
        return matches.map((match) => ({
            externalId: match.external_id,
            date: new Date(match.date),
            competitionId: match.competition_id,
            statsSynced: match.stats_synced === true
        }));
    }

    // Matches of the competitions with the kick-off in [from, to), with their teams, the earliest first
    async findFixturesBetween(competitionIds: number[], from: Date, to: Date): Promise<FixtureData[]> {
        const matches = await this.matchModel.find(
            {competition_id: {$in: competitionIds}, date: {$gte: from.toISOString(), $lt: to.toISOString()}},
            {date: 1, competition_id: 1, round: 1, home_team_id: 1, away_team_id: 1}
        ).sort({date: 1}).lean();
        return matches.map((match) => ({
            date: new Date(match.date),
            competitionId: match.competition_id,
            round: match.round ?? null,
            homeTeamId: match.home_team_id ?? null,
            awayTeamId: match.away_team_id ?? null
        }));
    }

    async findTeams(externalTeamIds: number[]): Promise<Map<number, TeamData>> {
        const teams = await this.teamModel.find({external_id: {$in: externalTeamIds}}, {external_id: 1, name: 1, logo: 1}).lean();
        return new Map(teams.map((team) => [team.external_id, {name: team.name, logo: team.logo ?? undefined}]));
    }

    // Matches of the competitions played before a moment whose player stats are already loaded
    countMatchesWithStats(competitionIds: number[], before: Date): Promise<number> {
        return this.matchModel.countDocuments(
            {competition_id: {$in: competitionIds}, stats_synced: true, date: {$lt: before.toISOString()}}
        );
    }

    // Goals and assists of every player that took part in the matches, added up in the database
    async findSeasonTotals(matchIds: number[]): Promise<SeasonTotals[]> {
        if (matchIds.length === 0) return [];
        const totals = await this.statsModel.aggregate<{_id: number; goals: number; assists: number}>([
            {$match: {match_id: {$in: matchIds}}},
            {$group: {_id: '$player_id', goals: {$sum: '$goals'}, assists: {$sum: '$assists'}}}
        ]);
        return totals.map((item) => ({playerId: item._id, goals: item.goals, assists: item.assists}));
    }

    // Stats of the players in the matches (of every player when no ids are given)
    async findPlayerMatchStats(matchIds: number[], externalPlayerIds?: number[]): Promise<MatchStats[]> {
        if (matchIds.length === 0 || externalPlayerIds?.length === 0) return [];
        const filter = externalPlayerIds
            ? {match_id: {$in: matchIds}, player_id: {$in: externalPlayerIds}}
            : {match_id: {$in: matchIds}};
        const stats = await this.statsModel.find(filter).lean();
        return stats.map((item) => ({
            playerId: item.player_id,
            matchId: item.match_id,
            teamId: item.team_id ?? null,
            minutesPlayed: item.minutes_played ?? 0,
            goals: item.goals ?? 0,
            assists: item.assists ?? 0,
            yellowCards: item.yellow_cards ?? 0,
            redCards: item.red_cards ?? 0,
            ownGoals: item.own_goals ?? 0,
            penaltiesMissed: item.penalties_missed ?? 0,
            shotsOnTarget: item.shots_on_target ?? 0,
            keyPasses: item.key_passes ?? 0,
            saves: item.saves ?? 0,
            successfulDribbles: item.successful_dribbles ?? 0,
            duelsWon: item.duels_won ?? 0,
            foulsCommitted: item.fouls_committed ?? 0,
            goalsConcededOnPitch: item.goals_conceded_on_pitch ?? 0
        }));
    }

    // Table of a domestic league before a moment: the one after the highest round with a match already started (the
    // round number is the football-data matchday). Null when no round started or the table is missing.
    async findTableBefore(competitionId: number, before: Date): Promise<TablePositions | null> {
        const matches = await this.matchModel.find(
            {competition_id: competitionId, date: {$lt: before.toISOString()}}, {round: 1}
        ).lean();
        const rounds = matches
            .map((match) => Number(match.round?.split(' ').at(-1)))
            .filter((round) => Number.isInteger(round));
        if (rounds.length === 0) return null;

        const standing = await this.standingModel.findOne(
            {competition_id: competitionId, matchday: {$lte: Math.max(...rounds)}}
        ).sort({matchday: -1}).lean();
        if (!standing) return null;
        return {
            positions: new Map(standing.table.map((row) => [row.team_id, row.position])),
            size: standing.table.length
        };
    }
}
