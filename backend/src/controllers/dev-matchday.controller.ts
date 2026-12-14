import { ApiBearerAuth, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Controller, HttpCode, Post, Query, UseGuards, ParseIntPipe } from "@nestjs/common";
import { FirebaseAuthGuard } from "../auth/firebase-auth.guard";
import { ClosingReport, MatchdayScoringService } from "../services/matchday-scoring.service";

// Development only (HU67): it is not registered when NODE_ENV is "production". Closes the finished matchdays at once,
// without waiting for the periodic task, to test the scoring by moving the simulated clock (SIMULATED_DATE_OFFSET_DAYS).
@ApiTags('dev')
@ApiBearerAuth()
@Controller('dev')
@UseGuards(FirebaseAuthGuard)
export class DevMatchdayController {
    constructor(private readonly matchdayScoringService: MatchdayScoringService) {}

    @Post('matchdays/close')
    @HttpCode(200)
    @ApiQuery({name: 'leagueId', required: false, description: 'Only this league (all of them by default)'})
    close(@Query('leagueId', new ParseIntPipe({optional: true})) leagueId?: number): Promise<ClosingReport> {
        return this.matchdayScoringService.closePending(leagueId);
    }
}
