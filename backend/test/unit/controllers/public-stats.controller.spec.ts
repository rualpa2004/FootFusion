import { INestApplication } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { App } from "supertest/types";
import { PublicStatsController } from "../../../src/controllers/public-stats.controller";
import { PublicStatsService } from "../../../src/services/public-stats.service";

jest.mock('../../../src/services/public-stats.service', () => ({PublicStatsService: class PublicStatsService {}}));

describe('PublicStatsController', () => {
    let app: INestApplication<App>;
    let stats: {getStats: jest.Mock};

    beforeEach(async () => {
        stats = {getStats: jest.fn().mockResolvedValue({competitionId: null})};
        const module = await Test.createTestingModule({
            controllers: [PublicStatsController],
            providers: [{provide: PublicStatsService, useValue: stats}]
        }).compile();
        app = module.createNestApplication<INestApplication<App>>();
        await app.init();
    });

    afterEach(async () => {
        await app.close();
    });

    it('GET /public/stats answers without authentication', async () => {
        // Expected: 200 without an Authorization header, and all the competitions (no id).
        await request(app.getHttpServer()).get('/public/stats').expect(200).expect({competitionId: null});

        expect(stats.getStats).toHaveBeenCalledWith(undefined);
    });

    it('passes the chosen competition as a number', async () => {
        // Expected: 200 and getStats(119924).
        await request(app.getHttpServer()).get('/public/stats?competition=119924').expect(200);

        expect(stats.getStats).toHaveBeenCalledWith(119924);
    });

    it('rejects a competition that is not a number', async () => {
        // Expected: 400 and the service is not called.
        await request(app.getHttpServer()).get('/public/stats?competition=laliga').expect(400);

        expect(stats.getStats).not.toHaveBeenCalled();
    });

    it('has no guard, on the controller or on the route', () => {
        // Expected: no guards metadata (FirebaseAuthGuard is not used).
        expect(Reflect.getMetadata(GUARDS_METADATA, PublicStatsController)).toBeUndefined();
        const route = Object.getOwnPropertyDescriptor(PublicStatsController.prototype, 'getStats')!.value as object;
        expect(Reflect.getMetadata(GUARDS_METADATA, route)).toBeUndefined();
    });
});
