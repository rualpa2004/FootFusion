import pytest
from services.team_ratings import TeamRatings, table_strength
from tests.competition_ids import CHAMPIONS_LEAGUE, LA_LIGA

def ratings():
    # Team 1 was the 1st of 3 and team 2 the 2nd; team 3 is promoted.
    return TeamRatings({LA_LIGA: {1, 2, 3}}, {1: (1, 3), 2: (2, 3)})

@pytest.mark.parametrize("position, expected", [(1, 1.15), (11, 1.0), (21, 0.85)])
def test_table_strength(position, expected):
    assert table_strength(position, 21) == pytest.approx(expected)

def test_starts_with_the_previous_season():
    # Expected: the previous table, the last strength for the promoted team and 1 for a team without league.
    teams = ratings()
    assert [teams.strength(team_id) for team_id in (1, 2, 3, 99, None)] == pytest.approx([1.15, 1.0, 0.85, 1, 1])

def test_moves_to_the_current_table_in_ten_matches():
    # Team 3 wins every match against team 1.
    # Expected: after 1 match, a tenth of the way from 0.85 to 1.15; after 10 matches, and later, all of it.
    teams = ratings()
    teams.add_result(LA_LIGA, 3, 1, (1, 0))
    assert teams.strength(3) == pytest.approx(0.88)
    for _ in range(9):
        teams.add_result(LA_LIGA, 1, 3, (0, 1))
    assert teams.strength(3) == pytest.approx(1.15)
    assert teams.strength(1) == pytest.approx(0.85)
    teams.add_result(LA_LIGA, 1, 3, (0, 1))
    assert teams.strength(3) == pytest.approx(1.15)

def test_goal_difference_and_goals_break_ties():
    # Expected: every team has a 3-point win; team 2 has the best difference and team 1 has more goals than team 3.
    teams = TeamRatings({LA_LIGA: {1, 2, 3}}, {})
    for _ in range(5):
        teams.add_result(LA_LIGA, 1, 3, (3, 2))
        teams.add_result(LA_LIGA, 3, 2, (1, 0))
        teams.add_result(LA_LIGA, 2, 1, (2, 0))
    assert [teams.strength(team_id) for team_id in (2, 3, 1)] == pytest.approx([1.15, 1.0, 0.85])

def test_ignores_the_champions_league_and_matches_without_score():
    teams = ratings()
    teams.add_result(CHAMPIONS_LEAGUE, 3, 1, (5, 0))
    teams.add_result(LA_LIGA, 3, 1, None)
    assert teams.strength(3) == pytest.approx(0.85)
