import { ApiQuery, ApiTags } from "@nestjs/swagger";
import { Controller, Get, ParseIntPipe, Query } from "@nestjs/common";
import { PublicStatsService } from "../services/public-stats.service";
import { PublicStatsDTO } from "../dtos/public/public-stats.dto";

// Data of the public page. Without FirebaseAuthGuard on purpose: anyone can read it and it has no personal data.
@ApiTags('public')
@Controller('public')
export class PublicStatsController {
    constructor(private readonly publicStatsService: PublicStatsService) {}

    // Without competition: all of them together
    @Get('stats')
    @ApiQuery({name: 'competition', required: false, type: Number})
    getStats(@Query('competition', new ParseIntPipe({optional: true})) competition?: number): Promise<PublicStatsDTO> {
        return this.publicStatsService.getStats(competition);
    }
}
