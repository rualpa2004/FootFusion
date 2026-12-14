import {Injectable} from "@nestjs/common";
import {InjectRepository} from "@nestjs/typeorm";
import {EntityManager, In, IsNull, Repository} from "typeorm";
import {PlayerProperty} from "../entities/player-property.entity";

// Rows inserted per query when a league is created
const INSERT_CHUNK_SIZE = 500;

@Injectable()
export class PlayerPropertyRepository {

    constructor(
        @InjectRepository(PlayerProperty)
        private readonly repository: Repository<PlayerProperty>
    ) {}

    // Inside a transaction the queries must use its entity manager
    private repo(manager?: EntityManager): Repository<PlayerProperty> {
        return manager ? manager.getRepository(PlayerProperty) : this.repository;
    }

    findAll(): Promise<PlayerProperty[]> {
        return this.repository.find();
    }

    findById(id: number): Promise<PlayerProperty | null> {
        return this.repository.findOne({where: {id}});
    }

    findByTeamFantasy(teamFantasyId: number): Promise<PlayerProperty[]> {
        return this.repository.find({where: {teamFantasyId}});
    }

    findByIds(ids: number[]): Promise<PlayerProperty[]> {
        if (ids.length === 0) return Promise.resolve([]);
        return this.repository.find({where: {id: In(ids)}});
    }

    // Id and real player of every player of the league (to add the points of a matchday to all of them)
    findIdsByLeague(leagueId: number): Promise<Pick<PlayerProperty, 'id' | 'externalPlayerId'>[]> {
        return this.repository.find({where: {leagueId}, select: {id: true, externalPlayerId: true}});
    }

    // One result per league the real player exists in
    findByExternalPlayerId(externalPlayerId: number): Promise<PlayerProperty[]> {
        return this.repository.find({where: {externalPlayerId}});
    }

    findByExternalPlayerIdAndLeague(externalPlayerId: number, leagueId: number): Promise<PlayerProperty | null> {
        return this.repository.findOne({where: {externalPlayerId, leagueId}});
    }

    findFreeAgents(leagueId: number, manager?: EntityManager): Promise<PlayerProperty[]> {
        return this.repo(manager).find({where: {leagueId, teamFantasyId: IsNull()}});
    }

    countPlayersByTeamFantasy(teamFantasyId: number): Promise<number> {
        return this.repository.count({where: {teamFantasyId}});
    }

    async insertMany(rows: Partial<PlayerProperty>[], manager?: EntityManager): Promise<void> {
        const repository = this.repo(manager);
        for (let start = 0; start < rows.length; start += INSERT_CHUNK_SIZE) {
            await repository.insert(rows.slice(start, start + INSERT_CHUNK_SIZE));
        }
    }

    // Adds the points of a matchday to the players (PlayerProperty id -> points). One query per different value, not
    // per player, because most players get the same few values.
    async addPoints(pointsById: Map<number, number>, manager: EntityManager): Promise<void> {
        const idsByPoints = new Map<number, number[]>();
        for (const [id, points] of pointsById) {
            if (points !== 0) idsByPoints.set(points, [...(idsByPoints.get(points) ?? []), id]);    //Setting the points to all players (newPoints, playerId)
        }
        const repository = this.repo(manager);
        for (const [points, ids] of idsByPoints) {
            await repository.increment({id: In(ids)}, 'totalPoints', points);       //Adding the new points for each player (increment)
        }
    }

    create(data: Partial<PlayerProperty>): Promise<PlayerProperty> {
        const playerProperty = this.repository.create(data);
        return this.repository.save(playerProperty);
    }

    save(playerProperty: PlayerProperty): Promise<PlayerProperty> {
        return this.repository.save(playerProperty);
    }

    saveMany(playerProperties: PlayerProperty[], manager?: EntityManager): Promise<PlayerProperty[]> {
        return this.repo(manager).save(playerProperties);
    }

    async delete(id: number): Promise<void> {
        await this.repository.delete(id);
    }
}
