import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "../entities/user.entity";
import { League } from "../entities/league.entity";
import { TeamFantasy } from "../entities/team-fantasy.entity";
import { MatchdayScore } from "../entities/matchday-score.entity";
import { MatchdayPlayerScore } from "../entities/matchday-player-score.entity";
import { PublicStatsRepository } from "../repositories/public-stats.repository";
import { PublicStatsService } from "../services/public-stats.service";
import { PublicStatsController } from "../controllers/public-stats.controller";
import { SportsDataModule } from "./sports-data.module";
import { MatchdayModule } from "./matchday.module";

// Public page: global stats without authentication
@Module({
    imports: [
        TypeOrmModule.forFeature([User, League, TeamFantasy, MatchdayScore, MatchdayPlayerScore]),
        SportsDataModule,
        MatchdayModule
    ],
    controllers: [PublicStatsController],
    providers: [PublicStatsRepository, PublicStatsService]
})
export class PublicStatsModule {}
