from config.market_value import CURRENT_STRENGTH_RANGE, CURRENT_TABLE_FULL_WEIGHT, MAX_CURRENT_STRENGTH

def table_strength(position, teams_count):
    """T of a position: MAX_CURRENT_STRENGTH for the 1st, decreasing linearly to the last one."""
    return MAX_CURRENT_STRENGTH - CURRENT_STRENGTH_RANGE * (position - 1) / (teams_count - 1)

class TeamRatings:
    """Current strength T of every team. It starts with the previous season table and moves to the current one.

    The current table is built from the results, not read from the standings collection: those tables are saved by
    matchday, so they include matches that had not been played yet on the day that is being calculated."""

    def __init__(self, league_teams, previous_positions):
        """league_teams: {domestic competition id: team ids}.
        previous_positions: {team id: (position, teams count)}; the promoted teams are missing and count as the last."""
        self._league_teams = league_teams
        last = MAX_CURRENT_STRENGTH - CURRENT_STRENGTH_RANGE
        self._previous = {
            team_id: table_strength(*previous_positions[team_id]) if team_id in previous_positions else last
            for team_ids in league_teams.values() for team_id in team_ids
        }
        self._records = {team_id: {"points": 0, "difference": 0, "goals": 0, "played": 0} for team_id in self._previous}
        self._current = dict(self._previous)

    def add_result(self, competition_id, home_team_id, away_team_id, score):
        teams = self._league_teams.get(competition_id, ())
        if score is None or home_team_id not in teams or away_team_id not in teams:
            return
        home_goals, away_goals = score
        self._add(home_team_id, home_goals, away_goals)
        self._add(away_team_id, away_goals, home_goals)
        self._update(teams)

    def strength(self, team_id):
        """1 for the teams without a domestic league in FootFusion."""
        return self._current.get(team_id, 1.0)

    def _add(self, team_id, scored, conceded):
        record = self._records[team_id]
        if scored > conceded:
            record["points"] += 3
        elif scored == conceded:
            record["points"] += 1
        record["difference"] += scored - conceded
        record["goals"] += scored
        record["played"] += 1

    def _update(self, teams):
        def order(team_id):
            record = self._records[team_id]
            return -record["points"], -record["difference"], -record["goals"], team_id

        for position, team_id in enumerate(sorted(teams, key = order), start = 1):
            weight = min(1, self._records[team_id]["played"] / CURRENT_TABLE_FULL_WEIGHT)
            previous = self._previous[team_id]
            self._current[team_id] = previous + (table_strength(position, len(teams)) - previous) * weight
