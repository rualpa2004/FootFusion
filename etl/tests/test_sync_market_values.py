from datetime import date
import pytest
from scripts import sync_market_values as script
from tests.competition_ids import LA_LIGA

FIXTURES = [{"date": "2025-08-15T17:00:00.000Z"}, {"date": "2025-08-17T17:00:00.000Z"}]

def rows(*team_ids):
    return [{"team_id": team_id, "position": position} for position, team_id in enumerate(team_ids, start = 1)]

def played(match_id, day, round_name = "Regular Season - 1"):
    return {
        "external_id": match_id, "date": f"2025-08-{day}T17:00:00.000Z", "round": round_name, "competition_id": LA_LIGA,
        "home_team_id": 10, "away_team_id": 11, "score_current": "2 - 1"
    }

def player_stats(player_id, team_id, **values):
    names = ("goals", "assists", "yellow_cards", "red_cards", "own_goals", "penalties_missed", "shots_on_target",
             "key_passes", "saves", "successful_dribbles", "duels_won", "fouls_committed", "goals_conceded_on_pitch")
    return {"player_id": player_id, "team_id": team_id, "minutes_played": 90, **dict.fromkeys(names, 0), **values}

@pytest.fixture
def store(monkeypatch):
    """market_values in memory, with the initial values of the 14th, and the rest of the data of the script."""
    saved = {(1, "2025-08-14"): 23_400_000, (2, "2025-08-14"): 9_100_000}

    def delete_from(day):
        for key in [key for key in saved if key[1] >= day]:
            del saved[key]

    def insert(market_values):
        for value in market_values:
            assert (value.player_id, value.date) not in saved       # The unique index of the collection
            saved[value.player_id, value.date] = value.value

    replacements = {
        "_relevant_fixtures": lambda season: FIXTURES,
        "_tables": lambda season: {LA_LIGA: rows(10, 11)},
        "find_all_teams": lambda: [{"external_id": 10}, {"external_id": 11}],
        "find_all_players": lambda: [
            {"external_id": 1, "name": "A", "position_group": "FWD", "team_id": 10},
            {"external_id": 2, "name": "B", "position_group": "FWD", "team_id": 11},
            {"external_id": 3, "name": "C", "position_group": None, "team_id": 11}
        ],
        "find_synced_matches": lambda season: [played(100, 15)],
        "find_stats_by_match": lambda: {100: [player_stats(1, 10, goals = 1), player_stats(2, 11), player_stats(3, 11)]},
        "find_market_values_on": lambda day: {key[0]: value for key, value in saved.items() if key[1] == day},
        "find_last_market_value_date": lambda: max(day for _, day in saved),
        "ensure_market_value_indexes": lambda: None,
        "delete_market_values_from": delete_from,
        "insert_market_values": insert
    }
    for name, replacement in replacements.items():
        monkeypatch.setattr(script, name, replacement)
    return saved

def test_adapt_played_match_scores_every_player_with_position():
    # Expected: the points of the standard scoring (goal 4, minutes 2, clean sheet 1); player 3 has no position.
    result = script.adapt_played_match(played(100, 15), [player_stats(1, 10, goals = 1), player_stats(3, 11)], {1: "FWD"})
    assert result.score == (2, 1)
    assert list(result.appearances) == [1]
    assert (result.appearances[1].team_id, result.appearances[1].minutes, result.appearances[1].points) == (10, 90, 7)

def test_load_matches_ignores_the_rounds_out_of_footfusion(store, monkeypatch):
    monkeypatch.setattr(script, "find_synced_matches", lambda season: [played(100, 15), played(101, 16, "Relegation Round")])
    assert len(script._load_matches(2025, {1: "FWD"})) == 1

@pytest.mark.parametrize("today, expected", [(date(2026, 12, 29), "2025-08-18"), (date(2025, 8, 16), "2025-08-16")])
def test_last_value_date(today, expected):
    # Expected: the day after the last match, or today when the season has not finished.
    assert script.last_value_date(FIXTURES, today) == expected

def test_run_saves_every_day_and_keeps_the_initial_values(store):
    # Expected: the 2 players with position, from the 15th to the 18th (day after the last match).
    script.run(2025)
    assert sorted({day for _, day in store}) == [f"2025-08-{day}" for day in range(14, 19)]
    assert len(store) == 2 * 5
    assert store[1, "2025-08-14"] == 23_400_000

def test_a_second_run_saves_the_same_values(store):
    # Expected: an interrupted day is completed and nothing is duplicated.
    script.run(2025)
    complete = dict(store)
    del store[2, "2025-08-18"]
    script.run(2025)
    assert store == complete

def test_only_a_rebuild_changes_the_days_already_saved(store):
    # Expected: the normal execution keeps the saved value of the 16th and the rebuild calculates it again.
    script.run(2025)
    original = store[1, "2025-08-16"]
    store[1, "2025-08-16"] = 1
    script.run(2025)
    assert store[1, "2025-08-16"] == 1
    script.run(2025, rebuild = True)
    assert store[1, "2025-08-16"] == original

def test_dry_run_saves_nothing(store):
    before = dict(store)
    script.run(2025, dry_run = True)
    assert store == before

def test_run_needs_the_initial_values(store):
    store.clear()
    with pytest.raises(RuntimeError, match = "init_market_values"):
        script.run(2025)

def test_save_values_in_batches(store, monkeypatch):
    # Expected: 3 days of 2 players in batches of at least 3 values: one of 4 and the last one of 2.
    batches = []
    monkeypatch.setattr(script, "BATCH_SIZE", 3)
    monkeypatch.setattr(script, "insert_market_values", lambda values: batches.append(len(values)))
    days = [(f"2025-08-{day}", {1: 1, 2: 2}) for day in (14, 15, 16, 17)]
    assert script.save_values(days, "2025-08-15") == 6
    assert batches == [4, 2]
