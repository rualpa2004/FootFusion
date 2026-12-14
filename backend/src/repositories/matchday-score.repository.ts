import {Injectable} from "@nestjs/common";
import {InjectRepository} from "@nestjs/typeorm";
import {EntityManager, Repository} from "typeorm";
import {MatchdayScore} from "../entities/matchday-score.entity";
import {MatchdayPlayerScore} from "../entities/matchday-player-score.entity";

// Result of a team on a matchday with the points of its starters, to be saved when the matchday closes
export type MatchdayScoreData = Omit<MatchdayScore, 'id' | 'closedAt' | 'teamFantasy' | 'players'> & {
    players: Omit<MatchdayPlayerScore, 'matchdayScoreId' | 'matchdayScore' | 'playerProperty'>[];
};

@Injectable()
export class MatchdayScoreRepository {

    constructor(
        @InjectRepository(MatchdayScore)
        private readonly repository: Repository<MatchdayScore>
    ) {}

    // Results of the teams of a league on a closed matchday, with their starters
    findByLeagueAndMatchday(leagueId: number, matchday: number): Promise<MatchdayScore[]> {
        return this.repository.find({
            where: {matchday, teamFantasy: {leagueId}},
            relations: {players: true}
        });
    }

    async createMany(results: MatchdayScoreData[], manager: EntityManager): Promise<void> {
        const scores = manager.getRepository(MatchdayScore);
        const players = manager.getRepository(MatchdayPlayerScore);
        for (const {players: starters, ...result} of results) {
            const saved = await scores.save(scores.create(result));
            if (starters.length > 0) {
                await players.insert(starters.map((starter) => ({...starter, matchdayScoreId: saved.id})));
            }
        }
    }
}
