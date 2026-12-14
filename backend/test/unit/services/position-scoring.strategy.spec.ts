import { MatchStats, SCORING_STRATEGIES } from "../../../src/services/scoring/position-scoring.strategy";
import { ScoringSettings } from "../../../src/config/scoring.constants";

// Liga A: the lowest values of every setting; Liga B: the highest (the examples of the market value proposal)
const LEAGUE_A: ScoringSettings = {
    minutesMaxPoints: 1, forwardGoalPoints: 3, assistPoints: 2, defenderCleanSheetPoints: 3, goalsConcededPenalty: -1,
    yellowCardPenalty: -1, redCardPenalty: -2, missedPenaltyPenalty: -1, ownGoalPenalty: -1, duelsWonPoints: 1,
    foulsCommittedPenalty: -1
};
const LEAGUE_B: ScoringSettings = {
    minutesMaxPoints: 3, forwardGoalPoints: 5, assistPoints: 4, defenderCleanSheetPoints: 5, goalsConcededPenalty: -2,
    yellowCardPenalty: -2, redCardPenalty: -4, missedPenaltyPenalty: -2, ownGoalPenalty: -3, duelsWonPoints: 2,
    foulsCommittedPenalty: -2
};

function stats(values: Partial<MatchStats>): MatchStats {
    return {
        playerId: 1, matchId: 1, teamId: 10, minutesPlayed: 90, goals: 0, assists: 0, yellowCards: 0, redCards: 0,
        ownGoals: 0, penaltiesMissed: 0, shotsOnTarget: 0, keyPasses: 0, saves: 0, successfulDribbles: 0, duelsWon: 0,
        foulsCommitted: 0, goalsConcededOnPitch: 1, ...values
    };
}

const {GK, DEF, MID, FWD} = SCORING_STRATEGIES;

describe('Position scoring strategies', () => {
    describe('real example: Alavés 2 - 1 Levante (LaLiga matchday 1)', () => {
        it.each([
            ['Toni Martínez (FWD): goal, 10 duels won, 2 key passes', FWD, stats({goals: 1, duelsWon: 10, keyPasses: 2}), 7, 13],
            ['Tenaglia (DEF): goal, 1 conceded', DEF, stats({goals: 1}), 5, 8],
            ['Aleñá (MID, 89\'): assist, 2 key passes, 3 fouls', MID, stats({minutesPlayed: 89, assists: 1, keyPasses: 2, foulsCommitted: 3}), 2, 5],
            ['Antonio Blanco (MID): 5 duels won', MID, stats({duelsWon: 5}), 2, 5],
            ['Sivera (GK): 2 saves, 1 conceded', GK, stats({saves: 2}), 1, 2],
            ['Toljan (DEF): goal, 2 conceded', DEF, stats({goals: 1, goalsConcededOnPitch: 2}), 4, 6],
            ['Iván Romero (FWD, 79\'): 10 duels won', FWD, stats({minutesPlayed: 79, duelsWon: 10}), 2, 6],
            ['Dela (DEF): 2 conceded', DEF, stats({goalsConcededOnPitch: 2}), -1, -1],
            ['Matías Moreno (DEF, 15\'): 1 conceded', DEF, stats({minutesPlayed: 15}), -1, -2]
        ])('%s', (_name, strategy, playerStats, pointsA, pointsB) => {
            // Expected: the points of the table of the proposal in both leagues.
            expect(strategy.score(playerStats, LEAGUE_A)).toBe(pointsA);
            expect(strategy.score(playerStats, LEAGUE_B)).toBe(pointsB);
        });
    });

    describe('minutes', () => {
        it.each([
            [3, 30, 0], [3, 31, 1], [3, 61, 2], [3, 90, 3],
            [2, 45, 0], [2, 61, 1], [2, 95, 2],
            [1, 89, 0], [1, 90, 1]
        ])('max %i points and %i minutes give %i', (max, minutes, points) => {
            // 1 goal conceded (no clean sheet, and a forward only loses points every 2).
            // Expected: only the last `max` tiers (>30', >60', 90'+) score, one point each.
            const settings = {...LEAGUE_A, minutesMaxPoints: max};
            expect(FWD.score(stats({minutesPlayed: minutes}), settings)).toBe(points);
        });

        it('a player who did not play scores 0, whatever his stats say', () => {
            // Expected: 0, even with a goal conceded and a card in the box-score.
            expect(DEF.score(stats({minutesPlayed: 0, yellowCards: 1}), LEAGUE_B)).toBe(0);
        });
    });

    describe('goals by position', () => {
        it.each([[FWD, 5], [MID, 6], [DEF, 7], [GK, 9]])('a goal adds the forward value plus the position bonus', (strategy, goal) => {
            // Expected: FWD 5, MID +1, DEF +2, GK +4 in Liga B (no minutes points with 0 max, 2 conceded so no clean sheet).
            const settings = {...LEAGUE_B, minutesMaxPoints: 0, goalsConcededPenalty: 0};
            expect(strategy.score(stats({goals: 1, goalsConcededOnPitch: 2}), settings)).toBe(goal);
        });
    });

    describe('clean sheet', () => {
        const settings = {...LEAGUE_B, minutesMaxPoints: 0};

        it.each([[GK, 6], [DEF, 5], [MID, 1], [FWD, 1]])('with 60 minutes or more', (strategy, points) => {
            // Expected: GK = DEF value + 1, DEF the configured value, MID and FWD always 1.
            expect(strategy.score(stats({minutesPlayed: 60, goalsConcededOnPitch: 0}), settings)).toBe(points);
        });

        it('does not count with less than 60 minutes', () => {
            // Expected: 0 for a defender who played 59 minutes without conceding.
            expect(DEF.score(stats({minutesPlayed: 59, goalsConcededOnPitch: 0}), settings)).toBe(0);
        });
    });

    describe('goals conceded', () => {
        const settings = {...LEAGUE_B, minutesMaxPoints: 0};

        it.each([[GK, -6], [DEF, -6], [MID, -2], [FWD, -2]])('3 goals conceded', (strategy, points) => {
            // Expected: -2 per goal for GK and DEF; -2 every 2 goals for MID and FWD (3 goals -> once).
            expect(strategy.score(stats({goalsConcededOnPitch: 3}), settings)).toBe(points);
        });
    });

    describe('cards', () => {
        const settings = {...LEAGUE_B, minutesMaxPoints: 0, goalsConcededPenalty: 0};

        it('a yellow card', () => {
            // Expected: -2.
            expect(MID.score(stats({yellowCards: 1}), settings)).toBe(-2);
        });

        it('a second yellow only counts as a red card', () => {
            // The box-score of a second yellow has 2 yellows and 1 red.
            // Expected: -4 (the red), not -8 (two yellows and the red).
            expect(MID.score(stats({yellowCards: 2, redCards: 1}), settings)).toBe(-4);
        });

        it('a yellow and then a straight red count both', () => {
            // Expected: -2 - 4 = -6.
            expect(MID.score(stats({yellowCards: 1, redCards: 1}), settings)).toBe(-6);
        });
    });

    describe('other actions', () => {
        const settings = {...LEAGUE_B, minutesMaxPoints: 0, goalsConcededPenalty: 0};

        it('penalties, own goals, duels and fouls use the league values', () => {
            // Expected: missed penalty -2, own goal -3, 10 duels +4, 6 fouls -4 -> -5.
            const playerStats = stats({penaltiesMissed: 1, ownGoals: 1, duelsWon: 10, foulsCommitted: 6});
            expect(MID.score(playerStats, settings)).toBe(-5);
        });

        it('fixed actions are the same in every league', () => {
            // Expected: 8 shots on target +2, 4 key passes +2, 6 dribbles +2 -> 6 in both leagues.
            const playerStats = stats({shotsOnTarget: 8, keyPasses: 4, successfulDribbles: 6});
            expect(FWD.score(playerStats, {...LEAGUE_A, minutesMaxPoints: 0, goalsConcededPenalty: 0})).toBe(6);
            expect(FWD.score(playerStats, settings)).toBe(6);
        });

        it('saves only score for goalkeepers', () => {
            // Expected: 5 saves -> +2 for a goalkeeper and 0 for a defender.
            expect(GK.score(stats({saves: 5}), settings)).toBe(2);
            expect(DEF.score(stats({saves: 5}), settings)).toBe(0);
        });
    });
});
