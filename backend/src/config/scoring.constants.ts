// Allowed values of the scoring settings that the league creator chooses (immutable after creation)
// Negative values are penalties. The fixed actions (shots on target, key passes, saves and dribbles) are not configurable.

export const SCORING_OPTIONS = {
    minutesMaxPoints: [1, 2, 3],            // 3: >30', >60' and 90'+ score; 2: >60' and 90'+; 1: only 90'+
    forwardGoalPoints: [3, 4, 5],           // MID +1, DEF +2 and GK +4 over this value
    assistPoints: [2, 3, 4],
    defenderCleanSheetPoints: [3, 4, 5],    // GK +1; MID and FWD always 1
    goalsConcededPenalty: [-1, -2],         // Per goal for GK and DEF, per 2 goals for MID and FWD
    yellowCardPenalty: [-1, -2],
    redCardPenalty: [-2, -4],
    missedPenaltyPenalty: [-1, -2],
    ownGoalPenalty: [-1, -2, -3],
    duelsWonPoints: [1, 2],                 // Every 5 duels won
    foulsCommittedPenalty: [-1, -2]         // Every 3 fouls committed
} as const;

export type ScoringSetting = keyof typeof SCORING_OPTIONS;
export type ScoringSettings = Record<ScoringSetting, number>;

// Default scoring: the values the create league form starts with (STANDARD_SCORING in the frontend). Each league scores
// with its own settings, so the global rankings of the public page need a common one.
export const DEFAULT_SCORING: ScoringSettings = {
    minutesMaxPoints: 2,
    forwardGoalPoints: 4,
    assistPoints: 3,
    defenderCleanSheetPoints: 4,
    goalsConcededPenalty: -1,
    yellowCardPenalty: -1,
    redCardPenalty: -2,
    missedPenaltyPenalty: -1,
    ownGoalPenalty: -2,
    duelsWonPoints: 1,
    foulsCommittedPenalty: -1
};

// Minutes tiers: more than 30', more than 60' and 90' or more. With a maximum of M points only the last M tiers score
// (1 point each), so completing the match always scores.
export const MINUTES_TIERS = [31, 61, 90];
export const CLEAN_SHEET_MIN_MINUTES = 60;
export const ATTACKER_CLEAN_SHEET_POINTS = 1;

// Points over forwardGoalPoints of a goal by position
export const GOAL_BONUS = {GK: 4, DEF: 2, MID: 1, FWD: 0} as const;
export const GOALKEEPER_CLEAN_SHEET_BONUS = 1;
// Goals conceded each goalsConcededPenalty applies to: every goal for GK and DEF, every 2 for MID and FWD
export const CONCEDED_GOALS_PER_PENALTY = {GK: 1, DEF: 1, MID: 2, FWD: 2} as const;
export const DUELS_WON_PER_POINTS = 5;
export const FOULS_COMMITTED_PER_PENALTY = 3;

// Fixed actions (+1 every N), the same in every league
export const SHOTS_ON_TARGET_PER_POINT = 4;
export const KEY_PASSES_PER_POINT = 2;
export const SAVES_PER_POINT = 2;               // Goalkeepers only
export const DRIBBLES_PER_POINT = 3;

export const CAPTAIN_MULTIPLIER = 1.5;

// The Champions League has no league phase and no zones.
export const DOMESTIC_ZONES: Record<number, {relegation: number; champions: number}> = {
    119924: {relegation: 3, champions: 4},      // La Liga
    33973: {relegation: 3, champions: 4},       // Premier League
    115669: {relegation: 3, champions: 4},      // Serie A
    67162: {relegation: 2, champions: 4},       // Bundesliga
    52695: {relegation: 2, champions: 3}        // Ligue 1
};

// The task that closes the finished matchdays runs every 15 minutes
export const MATCHDAY_CLOSING_CRON = '*/15 * * * *';
