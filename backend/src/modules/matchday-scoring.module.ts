import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { League } from "../entities/league.entity";
import { MatchdayScore } from "../entities/matchday-score.entity";
import { MatchdayPlayerScore } from "../entities/matchday-player-score.entity";
import { LeagueRepository } from "../repositories/league.repository";
import { MatchdayScoreRepository } from "../repositories/matchday-score.repository";
import { MatchdayScoringService } from "../services/matchday-scoring.service";
import { MatchdayResultsService } from "../services/matchday-results.service";
import { LeagueAccessService } from "../services/league-access.service";
import { MatchdayController } from "../controllers/matchday.controller";
import { DevMatchdayController } from "../controllers/dev-matchday.controller";
import { UserModule } from "./user.module";
import { TeamFantasyModule } from "./team-fantasy.module";
import { PlayerPropertyModule } from "./player-property.module";
import { LineupModule } from "./lineup.module";
import { SportsDataModule } from "./sports-data.module";
import { MatchdayModule } from "./matchday.module";

@Module({
    imports: [
        TypeOrmModule.forFeature([League, MatchdayScore, MatchdayPlayerScore]),
        UserModule,
        TeamFantasyModule,
        PlayerPropertyModule,
        LineupModule,
        SportsDataModule,
        MatchdayModule
    ],
    controllers: process.env.NODE_ENV === 'production'
        ? [MatchdayController]
        : [MatchdayController, DevMatchdayController],
    providers: [LeagueRepository, MatchdayScoreRepository, MatchdayScoringService, MatchdayResultsService, LeagueAccessService],
    exports: [MatchdayScoringService]
})
export class MatchdayScoringModule {}
