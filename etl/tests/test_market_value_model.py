import pytest
from services.market_value_model import Appearance, MarketValueModel, PlayedMatch, daily_values, form, next_value
from services.team_ratings import TeamRatings
from tests.competition_ids import CHAMPIONS_LEAGUE

def match(day, appearances, home = 10, away = 20):
    """A Champions League match (T = 1 for every team). appearances: {player id: (team id, points)}, all with 90'."""
    players = {player_id: Appearance(team_id, 90, points) for player_id, (team_id, points) in appearances.items()}
    return PlayedMatch(f"2025-08-{day:02}T19:00:00.000Z", CHAMPIONS_LEAGUE, home, away, (1, 0), players)

# The initial value of a forward with S = 1 is 13M.
def model(values, teams, strengths = None, group = "FWD"):
    positions = dict.fromkeys(teams, group)
    return MarketValueModel(positions, teams, values, strengths or {10: 1.0, 20: 1.0, 30: 1.0}, TeamRatings({}, {}))

def test_form_gives_more_weight_to_the_last_match():
    # Expected: the example of the proposal, (5·7 + 4·2 + 3·0 + 2·5 + 1·1) / 15 = 3.6, and the same weights with 3.
    assert form([7, 2, 0, 5, 1]) == pytest.approx(3.6)
    assert form([3, 0, 3]) == pytest.approx((15 + 9) / 12)

@pytest.mark.parametrize("value, performance, expected", [
    (30_000_000, 1.4, 30_163_636),      # +3 % · 0.4 with the brake: 25M / (25M + 30M)
    (13_000_000, 2, 13_256_579),        # Maximum rise: +1.97 %
    (13_000_000, 9, 13_256_579),        # A higher performance does not rise more
    (10_000_000, 1, 10_000_000),
    (10_000_000, 0.5, 9_900_000),
    (10_000_000, 0, 9_800_000),         # Maximum drop: -2 %
    (10_000_000, -3, 9_800_000),
    (505_000, 0, 500_000)               # Minimum value
])
def test_next_value(value, performance, expected):
    result = next_value(value, performance)
    assert result == expected
    assert isinstance(result, int)

def test_values_do_not_change_with_less_than_three_matches():
    # Expected: with I = 1 and T = 1 both values stay the same after 2 matches; the 3rd one separates them.
    values = model({1: 13_000_000, 2: 13_000_000}, {1: 10, 2: 10})
    for _ in range(2):
        values.play([match(1, {1: (10, 8), 2: (10, 0)})])
        values.next_day()
    assert values.values == {1: 13_000_000, 2: 13_000_000}

    values.play([match(1, {1: (10, 8), 2: (10, 0)})])
    values.next_day()
    assert values.values[1] > 13_000_000 > values.values[2]

def test_a_match_without_the_player_counts_as_zero():
    # Player 2 plays the first 3 matches like player 1 and then misses 5.
    # Expected: after the missed matches his form is 0 and he drops the maximum.
    values = model({1: 13_000_000, 2: 13_000_000}, {1: 10, 2: 10})
    values.play([match(1, {1: (10, 4), 2: (10, 4)})] * 3 + [match(1, {1: (10, 4)})] * 5)
    values.next_day()
    assert values.values == {1: 13_000_000, 2: 12_740_000}

def test_the_bench_does_not_change_the_average_of_the_position():
    # Player 2 never leaves the bench. Expected: the average is the one of player 1, so his index is exactly 1.
    values = model({1: 13_000_000, 2: 13_000_000}, {1: 10, 2: 10})
    bench = match(1, {1: (10, 4), 2: (10, 0)})
    bench.appearances[2].minutes = 0
    values.play([bench] * 3)
    values.next_day()
    assert values.values == {1: 13_000_000, 2: 12_740_000}

def test_change_of_team_keeps_the_value_and_the_form():
    # Player 1 plays 3 matches with team 10 and then moves to team 30, which had already played 3 without him.
    # Expected: he keeps his value, and the old matches of team 30 do not count as 0 for him.
    values = model({1: 13_000_000, 2: 13_000_000}, {1: 10, 2: 30})
    values.play([match(1, {1: (10, 4)})] * 3 + [match(1, {2: (30, 4)}, home = 30)] * 3)
    values.play([match(2, {1: (30, 4), 2: (30, 4)}, home = 30)])
    assert values.values[1] == 13_000_000
    values.next_day()
    assert values.values[1] == 13_000_000

def test_arrival_uses_the_new_team_and_the_evolution_of_the_position():
    # Player 3 has no value until his first squad list, when the median of the forwards has halved.
    # Expected: 13M x S of his team (1.8) x 0.5 = 11.7M, and his matches start to count then.
    values = model({1: 13_000_000, 2: 13_000_000}, {1: 10, 2: 10, 3: None}, {10: 1.0, 20: 1.8})
    values.play([match(1, {1: (10, 4), 2: (10, 4)})])
    assert 3 not in values.values
    values.values.update({1: 6_500_000, 2: 6_500_000})
    values.play([match(2, {1: (10, 4), 2: (10, 4), 3: (20, 0)})])
    assert values.values[3] == 11_700_000
    values.next_day()
    assert values.values[3] == 11_700_000

def test_arrival_replaces_the_value_of_a_player_never_called_up():
    # Player 2 is in the squad since August but his first squad list is after 5 matches.
    # Expected: his value had dropped; it becomes the entry one and the matches before do not count as 0.
    values = model({1: 13_000_000, 2: 13_000_000, 3: 13_000_000}, {1: 10, 2: 10, 3: 10})
    values.play([match(1, {1: (10, 4), 3: (10, 4)})] * 5)
    values.next_day()
    assert values.values[2] == 12_740_000
    values.play([match(2, {1: (10, 4), 2: (10, 0), 3: (10, 4)})])
    values.next_day()
    assert values.values[2] == 13_000_000

def test_daily_values_only_use_the_matches_of_the_days_before():
    # The three matches are on the 16th. Expected: the 15th and the 16th are still the initial value and the 17th is
    # the first one that changes; the days go from the one after the initial values to the last one.
    values = model({1: 13_000_000, 2: 13_000_000}, {1: 10, 2: 10})
    days = dict(daily_values(values, [match(16, {1: (10, 8), 2: (10, 0)})] * 3, "2025-08-14", "2025-08-17"))
    assert list(days) == ["2025-08-15", "2025-08-16", "2025-08-17"]
    assert days["2025-08-16"][1] == 13_000_000
    assert days["2025-08-17"][1] > 13_000_000
