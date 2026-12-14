import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Controller, Get, Param, ParseIntPipe, Req, UseGuards } from "@nestjs/common";
import { type AuthenticatedRequest, FirebaseAuthGuard } from "../auth/firebase-auth.guard";
import { MatchdayResultsService } from "../services/matchday-results.service";
import { MatchdayScoresDTO } from "../dtos/matchday/matchday-scores.dto";

// Points of the teams of a league on each matchday
@ApiTags('matchdays')
@ApiBearerAuth()
@Controller('leagues')
@UseGuards(FirebaseAuthGuard)
export class MatchdayController {
    constructor(private readonly matchdayResultsService: MatchdayResultsService) {}

    // The last matchday that started
    @Get(':id/matchdays')
    getCurrent(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest): Promise<MatchdayScoresDTO> {
        return this.matchdayResultsService.getMatchday(req.firebaseUid!, id);
    }

    @Get(':id/matchdays/:number')
    getMatchday(
        @Param('id', ParseIntPipe) id: number,
        @Param('number', ParseIntPipe) number: number,
        @Req() req: AuthenticatedRequest
    ): Promise<MatchdayScoresDTO> {
        return this.matchdayResultsService.getMatchday(req.firebaseUid!, id, number);
    }
}
