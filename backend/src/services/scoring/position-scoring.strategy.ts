import {
    ATTACKER_CLEAN_SHEET_POINTS, CLEAN_SHEET_MIN_MINUTES, CONCEDED_GOALS_PER_PENALTY, DRIBBLES_PER_POINT,
    DUELS_WON_PER_POINTS, FOULS_COMMITTED_PER_PENALTY, GOAL_BONUS, GOALKEEPER_CLEAN_SHEET_BONUS, KEY_PASSES_PER_POINT,
    MINUTES_TIERS, SAVES_PER_POINT, ScoringSettings, SHOTS_ON_TARGET_PER_POINT
} from "../../config/scoring.constants";
import { PositionGroup } from "../../config/league.constants";

// Stats of a player in a match (from the ETL)
export interface MatchStats {
    playerId: number;
    matchId: number;
    teamId: number | null;
    minutesPlayed: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
    ownGoals: number;
    penaltiesMissed: number;
    shotsOnTarget: number;
    keyPasses: number;
    saves: number;
    successfulDribbles: number;
    duelsWon: number;
    foulsCommitted: number;
    goalsConcededOnPitch: number;
}

function every(count: number, per: number, points: number): number {
    return Math.floor(count / per) * points;
}

export abstract class PositionScoringStrategy {

    // Points of the match with the league settings (an integer, before any multiplier)
    score(stats: MatchStats, settings: ScoringSettings): number {
        if (stats.minutesPlayed <= 0) return 0;
        return this.performancePoints(stats, settings)
            + this.disciplinePoints(stats, settings)
            + this.actionsPoints(stats, settings);
    }

    // Minutes, goals, assists, clean sheet and goals conceded
    protected performancePoints(stats: MatchStats, settings: ScoringSettings): number {
        return this.minutesPoints(stats.minutesPlayed, settings.minutesMaxPoints)
            + stats.goals * this.goalPoints(settings)
            + stats.assists * settings.assistPoints
            + this.cleanSheetPoints(stats, settings)
            + this.concededPoints(stats.goalsConcededOnPitch, settings);
    }

    // Cards, missed penalties, own goals and fouls committed (penalties, so 0 or negative)
    protected disciplinePoints(stats: MatchStats, settings: ScoringSettings): number {
        return this.cardPoints(stats, settings)
            + stats.penaltiesMissed * settings.missedPenaltyPenalty
            + stats.ownGoals * settings.ownGoalPenalty
            + every(stats.foulsCommitted, FOULS_COMMITTED_PER_PENALTY, settings.foulsCommittedPenalty);
    }

    // Actions that score every N: duels won (configurable) and the fixed ones (shots on target, key passes,
    // dribbles and the goalkeepers' saves)
    protected actionsPoints(stats: MatchStats, settings: ScoringSettings): number {
        return every(stats.duelsWon, DUELS_WON_PER_POINTS, settings.duelsWonPoints)
            + every(stats.shotsOnTarget, SHOTS_ON_TARGET_PER_POINT, 1)
            + every(stats.keyPasses, KEY_PASSES_PER_POINT, 1)
            + every(stats.successfulDribbles, DRIBBLES_PER_POINT, 1)
            + (this.savesPerPoint ? every(stats.saves, this.savesPerPoint, 1) : 0);
    }

    // Saves needed for each point; null when the position does not score them
    protected readonly savesPerPoint: number | null = null;

    protected abstract readonly position: PositionGroup;

    // A tier scores when it is one of the last `maxPoints` tiers reached
    protected minutesPoints(minutes: number, maxPoints: number): number {
        const tiersReached = MINUTES_TIERS.filter((tier) => minutes >= tier).length;
        return Math.max(0, tiersReached - (MINUTES_TIERS.length - maxPoints));
    }

    protected goalPoints(settings: ScoringSettings): number {
        return settings.forwardGoalPoints + GOAL_BONUS[this.position];
    }

    protected cleanSheetPoints(stats: MatchStats, settings: ScoringSettings): number {
        const kept = stats.minutesPlayed >= CLEAN_SHEET_MIN_MINUTES && stats.goalsConcededOnPitch === 0;
        return kept ? this.cleanSheetValue(settings) : 0;
    }

    protected abstract cleanSheetValue(settings: ScoringSettings): number;

    protected concededPoints(goalsConceded: number, settings: ScoringSettings): number {
        return every(goalsConceded, CONCEDED_GOALS_PER_PENALTY[this.position], settings.goalsConcededPenalty);
    }

    // A second yellow is a red card: the box-score then has 2 yellows and 1 red, and only the red counts. A yellow followed by a straight red (1 and 1) counts both.
    protected cardPoints(stats: MatchStats, settings: ScoringSettings): number {
        const yellows = stats.yellowCards >= 2 ? 0 : stats.yellowCards;
        const red = stats.redCards > 0 || stats.yellowCards >= 2 ? settings.redCardPenalty : 0;
        return yellows * settings.yellowCardPenalty + red;
    }
}

export class GoalkeeperScoring extends PositionScoringStrategy {
    protected readonly position = 'GK';
    protected readonly savesPerPoint = SAVES_PER_POINT;

    protected cleanSheetValue(settings: ScoringSettings): number {
        return settings.defenderCleanSheetPoints + GOALKEEPER_CLEAN_SHEET_BONUS;
    }
}

export class DefenderScoring extends PositionScoringStrategy {
    protected readonly position = 'DEF';

    protected cleanSheetValue(settings: ScoringSettings): number {
        return settings.defenderCleanSheetPoints;
    }
}

export class MidfielderScoring extends PositionScoringStrategy {
    protected readonly position = 'MID';

    protected cleanSheetValue(): number {
        return ATTACKER_CLEAN_SHEET_POINTS;
    }
}

export class ForwardScoring extends PositionScoringStrategy {
    protected readonly position = 'FWD';

    protected cleanSheetValue(): number {
        return ATTACKER_CLEAN_SHEET_POINTS;
    }
}

// Strategy of each position
export const SCORING_STRATEGIES: Record<PositionGroup, PositionScoringStrategy> = {
    GK: new GoalkeeperScoring(),
    DEF: new DefenderScoring(),
    MID: new MidfielderScoring(),
    FWD: new ForwardScoring()
};
