import pytest
from services.scoring import match_points

def stats(**values):
    # 90 minutes and 1 goal conceded: 2 points of minutes and no clean sheet.
    return {
        "minutes_played": 90, "goals": 0, "assists": 0, "yellow_cards": 0, "red_cards": 0, "own_goals": 0,
        "penalties_missed": 0, "shots_on_target": 0, "key_passes": 0, "saves": 0, "successful_dribbles": 0,
        "duels_won": 0, "fouls_committed": 0, "goals_conceded_on_pitch": 1, **values
    }

@pytest.mark.parametrize("minutes, expected", [(0, 0), (45, 0), (60, 0), (61, 1), (89, 1), (90, 2), (120, 2)])
def test_minutes(minutes, expected):
    # Expected: 1 point for more than 60' and another one for 90' or more.
    assert match_points("FWD", stats(minutes_played = minutes)) == expected

def test_a_player_without_minutes_scores_nothing():
    # Expected: 0, even with a card shown on the bench.
    assert match_points("DEF", stats(minutes_played = 0, yellow_cards = 1)) == 0

@pytest.mark.parametrize("group, expected", [("FWD", 6), ("MID", 7), ("DEF", 7), ("GK", 9)])
def test_goal_by_position(group, expected):
    # Expected: 2 of minutes + goal (4, 5, 6 or 8); DEF and GK lose 1 for the goal conceded.
    assert match_points(group, stats(goals = 1)) == expected

@pytest.mark.parametrize("group, expected", [("GK", 5), ("DEF", 4), ("MID", 1), ("FWD", 1)])
def test_clean_sheet_needs_60_minutes(group, expected):
    # Expected: the clean sheet with 60 minutes (no points of minutes yet) and nothing with 59.
    assert match_points(group, stats(minutes_played = 60, goals_conceded_on_pitch = 0)) == expected
    assert match_points(group, stats(minutes_played = 59, goals_conceded_on_pitch = 0)) == 0

@pytest.mark.parametrize("group, expected", [("GK", -1), ("DEF", -1), ("MID", 1), ("FWD", 1)])
def test_three_goals_conceded(group, expected):
    # Expected: 2 of minutes, -1 per goal for GK and DEF and -1 every 2 goals for MID and FWD.
    assert match_points(group, stats(goals_conceded_on_pitch = 3)) == expected

@pytest.mark.parametrize("yellows, reds, expected", [(1, 0, 1), (0, 1, 0), (2, 1, 0), (2, 0, 0), (1, 1, -1)])
def test_cards(yellows, reds, expected):
    # Expected: 2 of minutes, yellow -1, red -2; a second yellow only counts as a red.
    assert match_points("MID", stats(yellow_cards = yellows, red_cards = reds)) == expected

def test_other_penalties():
    # Expected: 2 of minutes, missed penalty -1, own goal -2 and 7 fouls -2 = -3.
    assert match_points("MID", stats(penalties_missed = 1, own_goals = 1, fouls_committed = 7)) == -3

def test_actions():
    # Expected: 2 of minutes, assist 3, 11 duels 2, 4 shots 1, 5 key passes 2 and 3 dribbles 1 = 11.
    values = stats(assists = 1, duels_won = 11, shots_on_target = 4, key_passes = 5, successful_dribbles = 3)
    assert match_points("FWD", values) == 11

def test_saves_only_score_for_goalkeepers():
    # Expected: 2 of minutes, -1 conceded, and 5 saves are +2 only for the goalkeeper.
    assert match_points("GK", stats(saves = 5)) == 3
    assert match_points("DEF", stats(saves = 5)) == 1
