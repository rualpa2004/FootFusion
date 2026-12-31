# Initial market value = position base x team strength S
BASE_VALUES = {"GK": 9_000_000, "DEF": 11_000_000, "MID": 12_000_000, "FWD": 13_000_000}

# S goes from MAX_STRENGTH (1st of the previous season) down to MAX_STRENGTH - STRENGTH_RANGE (last).
MAX_STRENGTH = 1.8
STRENGTH_RANGE = 1.1
PROMOTED_STRENGTH = 0.7             # Teams that were not in the previous season table of their league
CHAMPIONS_ONLY_STRENGTH = 1.0       # Teams with no domestic league in FootFusion (e.g. Benfica, PSV)

# Daily change of the value: performance index I (form / average of the position) x current team strength T
FORM_WEIGHTS = (5, 4, 3, 2, 1)      # Last matches of his team, the most recent first
MIN_FORM_MATCHES = 3                # With fewer matches there is not enough data: I = 1
MAX_CURRENT_STRENGTH = 1.15         # T of the 1st of the table
CURRENT_STRENGTH_RANGE = 0.30       # The last one has 1.15 - 0.30 = 0.85
CURRENT_TABLE_FULL_WEIGHT = 10      # Matches a team needs for its T to depend only on the current table

MAX_DAILY_RISE = 0.03
MAX_DAILY_DROP = 0.02
RISE_BRAKE = 25_000_000             # The rises are multiplied by RISE_BRAKE / (RISE_BRAKE + value)
MIN_VALUE = 500_000
