import {Injectable} from "@nestjs/common";
import {InjectRepository} from "@nestjs/typeorm";
import {IsNull, Not, Repository} from "typeorm";
import {User, UserRole} from "../entities/user.entity";
import {League} from "../entities/league.entity";
import {TeamFantasy} from "../entities/team-fantasy.entity";
import {MatchdayScore} from "../entities/matchday-score.entity";
import {MatchdayPlayerScore} from "../entities/matchday-player-score.entity";

export interface AppCounters {
    managers: number;
    leagues: number;
    teams: number;
}

// Points of a starter on a closed matchday of a league (the matchday number belongs to the calendar of that league)
export interface PlayerRecordRow {
    points: number;
    externalPlayerId: number;
    leagueId: number;
    matchday: number;
}

export interface MostPickedRow {
    externalPlayerId: number;
    picks: number;
}

// Leagues that closed some matchday: their competitions and their last closed matchday
export interface ClosedLeague {
    competitionIds: number[];
    lastClosedMatchday: number;
}

// Queries of the public page. They only give counts, points and football players, never users or fantasy teams.
@Injectable()
export class PublicStatsRepository {

    constructor(
        @InjectRepository(User) private readonly users: Repository<User>,
        @InjectRepository(League) private readonly leagues: Repository<League>,
        @InjectRepository(TeamFantasy) private readonly teams: Repository<TeamFantasy>,
        @InjectRepository(MatchdayScore) private readonly scores: Repository<MatchdayScore>,
        @InjectRepository(MatchdayPlayerScore) private readonly playerScores: Repository<MatchdayPlayerScore>
    ) {}

    async countAll(): Promise<AppCounters> {
        const [managers, leagues, teams] = await Promise.all([
            this.users.count({where: {role: UserRole.USER}}),
            this.leagues.count(),
            this.teams.count()
        ]);
        return {managers, leagues, teams};
    }

    async findBestTeamPoints(): Promise<number | null> {
        return this.scores.maximum('points');
    }

    // Highest points of a starter, among the captains or the rest (the oldest one when tied)
    async findBestPlayerScore(captain: boolean): Promise<PlayerRecordRow | null> {
        const row = await this.playerScores.createQueryBuilder('player')
            .innerJoin('player.matchdayScore', 'score')
            .innerJoin('score.teamFantasy', 'team')
            .innerJoin('player.playerProperty', 'property')
            .select('player.points', 'points')
            .addSelect('property.externalPlayerId', 'externalPlayerId')
            .addSelect('team.leagueId', 'leagueId')
            .addSelect('score.matchday', 'matchday')
            .where('player.captain = :captain', {captain})
            .orderBy('player.points', 'DESC')
            .addOrderBy('score.closedAt', 'ASC')
            .limit(1)
            .getRawOne<Record<keyof PlayerRecordRow, string | number>>();
        if (!row) return null;
        return {
            points: Number(row.points),
            externalPlayerId: Number(row.externalPlayerId),
            leagueId: Number(row.leagueId),
            matchday: Number(row.matchday)
        };
    }

    // Starter picked by the most teams on the last closed matchday of their league
    async findMostPicked(): Promise<MostPickedRow | null> {
        const row = await this.playerScores.createQueryBuilder('player')
            .innerJoin('player.matchdayScore', 'score')
            .innerJoin('score.teamFantasy', 'team')
            .innerJoin('team.league', 'league')
            .innerJoin('player.playerProperty', 'property')
            .select('property.externalPlayerId', 'externalPlayerId')
            .addSelect('COUNT(*)', 'picks')
            .where('score.matchday = league.lastClosedMatchday')
            .groupBy('property.externalPlayerId')
            .orderBy('picks', 'DESC')
            .addOrderBy('property.externalPlayerId', 'ASC')
            .limit(1)
            .getRawOne<Record<keyof MostPickedRow, string | number>>();
        if (!row) return null;
        return {externalPlayerId: Number(row.externalPlayerId), picks: Number(row.picks)};
    }

    // Teams that scored the last closed matchday of their league (also with an incomplete lineup)
    countTeamsOnLastClosedMatchday(): Promise<number> {
        return this.scores.createQueryBuilder('score')
            .innerJoin('score.teamFantasy', 'team')
            .innerJoin('team.league', 'league')
            .where('score.matchday = league.lastClosedMatchday')
            .getCount();
    }

    async findLeagueCompetitionIds(leagueId: number): Promise<number[]> {
        const league = await this.leagues.findOne({where: {id: leagueId}, relations: {competitions: true}});
        return league?.competitions.map((item) => item.competitionId) ?? [];
    }

    async findClosedLeagues(): Promise<ClosedLeague[]> {
        const leagues = await this.leagues.find({
            where: {lastClosedMatchday: Not(IsNull())},
            relations: {competitions: true}
        });
        return leagues.map((league) => ({
            competitionIds: league.competitions.map((item) => item.competitionId),
            lastClosedMatchday: league.lastClosedMatchday!
        }));
    }
}
