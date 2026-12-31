from config.scoring import (
    ASSIST_POINTS, CLEAN_SHEET_MIN_MINUTES, CLEAN_SHEET_POINTS, CONCEDED_GOALS_PER_PENALTY, DRIBBLES_PER_POINT,
    DUELS_WON_PER_POINT, FORWARD_GOAL_POINTS, FOULS_COMMITTED_PER_PENALTY, GOAL_BONUS, GOALS_CONCEDED_PENALTY,
    KEY_PASSES_PER_POINT, MINUTES_TIERS, MISSED_PENALTY_PENALTY, OWN_GOAL_PENALTY, RED_CARD_PENALTY, SAVES_PER_POINT,
    SHOTS_ON_TARGET_PER_POINT, YELLOW_CARD_PENALTY
)

def _performance_points(position_group, stats):
    minutes, conceded = stats["minutes_played"], stats["goals_conceded_on_pitch"]
    points = sum(1 for tier in MINUTES_TIERS if minutes >= tier)
    points += stats["goals"] * (FORWARD_GOAL_POINTS + GOAL_BONUS[position_group])
    points += stats["assists"] * ASSIST_POINTS
    if minutes >= CLEAN_SHEET_MIN_MINUTES and conceded == 0:
        points += CLEAN_SHEET_POINTS[position_group]
    return points + conceded // CONCEDED_GOALS_PER_PENALTY[position_group] * GOALS_CONCEDED_PENALTY

def _discipline_points(stats):
    # A second yellow is a red card: the box-score then has 2 yellows and 1 red, and only the red counts.
    second_yellow = stats["yellow_cards"] >= 2
    points = 0 if second_yellow else stats["yellow_cards"] * YELLOW_CARD_PENALTY
    if second_yellow or stats["red_cards"] > 0:
        points += RED_CARD_PENALTY
    points += stats["penalties_missed"] * MISSED_PENALTY_PENALTY + stats["own_goals"] * OWN_GOAL_PENALTY
    return points - stats["fouls_committed"] // FOULS_COMMITTED_PER_PENALTY

def _action_points(position_group, stats):
    points = stats["duels_won"] // DUELS_WON_PER_POINT + stats["shots_on_target"] // SHOTS_ON_TARGET_PER_POINT
    points += stats["key_passes"] // KEY_PASSES_PER_POINT + stats["successful_dribbles"] // DRIBBLES_PER_POINT
    if position_group == "GK":
        points += stats["saves"] // SAVES_PER_POINT
    return points

def match_points(position_group, stats):
    """Points of a player in a match with the standard scoring, without captain or zone multipliers.
    stats: a player_match_stats document."""
    if stats["minutes_played"] <= 0:
        return 0
    return _performance_points(position_group, stats) + _discipline_points(stats) + _action_points(position_group, stats)
