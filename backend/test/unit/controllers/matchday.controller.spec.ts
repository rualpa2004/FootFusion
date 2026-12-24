import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { MatchdayController } from "../../../src/controllers/matchday.controller";
import { DevMatchdayController } from "../../../src/controllers/dev-matchday.controller";
import { MatchdayResultsService } from "../../../src/services/matchday-results.service";
import { MatchdayScoringService } from "../../../src/services/matchday-scoring.service";
import { createControllerApp } from "./controller-test-app";

jest.mock('../../../src/services/matchday-results.service', () => ({MatchdayResultsService: class MatchdayResultsService {}}));
jest.mock('../../../src/services/matchday-scoring.service', () => ({MatchdayScoringService: class MatchdayScoringService {}}));

jest.mock('firebase-admin/auth', () => ({getAuth: jest.fn()}));

describe('MatchdayController', () => {
    let app: INestApplication<App>;
    let results: {getMatchday: jest.Mock};

    beforeEach(async () => {
        results = {getMatchday: jest.fn().mockResolvedValue({final: true})};
        // Every request is authenticated as uid-1
        app = await createControllerApp(MatchdayController, [{provide: MatchdayResultsService, useValue: results}]);
    });

    afterEach(async () => {
        await app.close();
    });

    it('GET /leagues/:id/matchdays gives the last matchday that started', async () => {
        // Expected: 200 and no matchday number.
        await request(app.getHttpServer()).get('/leagues/3/matchdays').expect(200).expect({final: true});

        expect(results.getMatchday).toHaveBeenCalledWith('uid-1', 3);
    });

    it('GET /leagues/:id/matchdays/:number gives that matchday', async () => {
        // Expected: 200 and the number as a number.
        await request(app.getHttpServer()).get('/leagues/3/matchdays/12').expect(200);

        expect(results.getMatchday).toHaveBeenCalledWith('uid-1', 3, 12);
    });

    it('rejects a matchday that is not a number', async () => {
        // Expected: 400 and the service is not called.
        await request(app.getHttpServer()).get('/leagues/3/matchdays/last').expect(400);

        expect(results.getMatchday).not.toHaveBeenCalled();
    });
});

describe('DevMatchdayController', () => {
    let app: INestApplication<App>;
    let scoring: {closePending: jest.Mock};

    beforeEach(async () => {
        scoring = {closePending: jest.fn().mockResolvedValue({closed: [{leagueId: 3, matchday: 2}], waiting: []})};
        app = await createControllerApp(DevMatchdayController, [{provide: MatchdayScoringService, useValue: scoring}]);
    });

    afterEach(async () => {
        await app.close();
    });

    it('POST /dev/matchdays/close closes the finished matchdays of every league', async () => {
        // Expected: 200 with the report, no league filter.
        await request(app.getHttpServer()).post('/dev/matchdays/close').expect(200)
            .expect({closed: [{leagueId: 3, matchday: 2}], waiting: []});

        expect(scoring.closePending).toHaveBeenCalledWith(undefined);
    });

    it('POST /dev/matchdays/close?leagueId= only closes that league', async () => {
        // Expected: the league id as a number.
        await request(app.getHttpServer()).post('/dev/matchdays/close?leagueId=3').expect(200);

        expect(scoring.closePending).toHaveBeenCalledWith(3);
    });
});
