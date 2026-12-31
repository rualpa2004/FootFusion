# Standard scoring of FootFusion, used to measure the performance that moves the market values.
# Same values as DEFAULT_SCORING in backend/src/config/scoring.constants.ts: a change there must be made here too.
MINUTES_TIERS = (61, 90)            # 1 point each
FORWARD_GOAL_POINTS = 4
GOAL_BONUS = {"GK": 4, "DEF": 2, "MID": 1, "FWD": 0}
ASSIST_POINTS = 3

CLEAN_SHEET_MIN_MINUTES = 60
CLEAN_SHEET_POINTS = {"GK": 5, "DEF": 4, "MID": 1, "FWD": 1}
GOALS_CONCEDED_PENALTY = -1
CONCEDED_GOALS_PER_PENALTY = {"GK": 1, "DEF": 1, "MID": 2, "FWD": 2}

YELLOW_CARD_PENALTY = -1
RED_CARD_PENALTY = -2
MISSED_PENALTY_PENALTY = -1
OWN_GOAL_PENALTY = -2

# Actions that score every N
DUELS_WON_PER_POINT = 5
SHOTS_ON_TARGET_PER_POINT = 4
KEY_PASSES_PER_POINT = 2
DRIBBLES_PER_POINT = 3
SAVES_PER_POINT = 2                 # Goalkeepers only
FOULS_COMMITTED_PER_PENALTY = 3     # -1 point
