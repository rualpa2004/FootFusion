from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import date, timedelta
from statistics import median
from config.market_value import (
    BASE_VALUES, FORM_WEIGHTS, MAX_DAILY_DROP, MAX_DAILY_RISE, MIN_FORM_MATCHES, MIN_VALUE, RISE_BRAKE
)

@dataclass
class Appearance:
    """A player in the squad list of a match, also when he did not leave the bench."""
    team_id: int
    minutes: int
    points: int

@dataclass
class PlayedMatch:
    date: str                   # ISO date and time
    competition_id: int
    home_team_id: int
    away_team_id: int
    score: tuple                # (home goals, away goals), None if unknown
    appearances: dict           # {player id: Appearance}

def form(points):
    """Weighted average of the points of the last matches, the most recent first."""
    weights = FORM_WEIGHTS[:len(points)]
    return sum(weight * value for weight, value in zip(weights, points)) / sum(weights)

def next_value(value, performance):
    """Value of the next day. performance: E = I x T; from 1 up the value rises, braked by the value itself."""
    if performance >= 1:
        change = min(MAX_DAILY_RISE, MAX_DAILY_RISE * (performance - 1)) * RISE_BRAKE / (RISE_BRAKE + value)
    else:
        change = max(-MAX_DAILY_DROP, MAX_DAILY_DROP * (performance - 1))
    return max(MIN_VALUE, round(value * (1 + change)))

class MarketValueModel:
    """Market values of every player, day by day. Each day only uses the matches of the days before."""

    def __init__(self, positions, teams, initial_values, initial_strengths, ratings):
        """positions: {player id: GK/DEF/MID/FWD}. teams: {player id: team id}, until his first squad list.
        initial_values: {player id: value}; a player without one gets his entry value when he arrives.
        initial_strengths: {team id: S}, the strength of the initial values. ratings: TeamRatings."""
        self.values = dict(initial_values)
        self._positions = positions
        self._teams = dict(teams)
        self._strengths = initial_strengths
        self._ratings = ratings
        self._last_points = {player_id: deque(maxlen = len(FORM_WEIGHTS)) for player_id in positions}
        self._arrived = set()
        self._position_points = {group: [0, 0] for group in BASE_VALUES}        # Points and matches with minutes
        self._initial_medians = self._medians()

    def play(self, matches):
        """Adds the matches of a day, in chronological order."""
        for match in matches:
            self._ratings.add_result(match.competition_id, match.home_team_id, match.away_team_id, match.score)
            arrivals = [player_id for player_id in match.appearances if player_id in self._positions and player_id not in self._arrived]
            medians = self._medians() if arrivals else {}
            for player_id in arrivals:
                self._arrive(player_id, match.appearances[player_id].team_id, medians)
            self._add_points(match)

    def next_day(self):
        """Moves every value one day."""
        averages = {group: points / matches if matches else 0 for group, (points, matches) in self._position_points.items()}
        for player_id, value in self.values.items():
            index = self._index(player_id, averages)
            self.values[player_id] = next_value(value, index * self._ratings.strength(self._teams.get(player_id)))

    def _medians(self):
        by_position = defaultdict(list)
        for player_id, value in self.values.items():
            by_position[self._positions[player_id]].append(value)
        return {group: median(values) for group, values in by_position.items()}

    def _arrive(self, player_id, team_id, medians):
        """First squad list of a player. The date of a signing is unknown, so this is when he arrives: he gets the
        initial value of his new team, moved as much as the median of his position, and his form starts from here."""
        group = self._positions[player_id]
        self._arrived.add(player_id)
        self._last_points[player_id].clear()
        if team_id in self._strengths:
            evolution = medians[group] / self._initial_medians[group] if group in self._initial_medians else 1
            self.values[player_id] = max(MIN_VALUE, round(BASE_VALUES[group] * self._strengths[team_id] * evolution))

    def _add_points(self, match):
        for player_id, appearance in match.appearances.items():
            if player_id not in self._positions:
                continue
            if appearance.team_id is not None:
                self._teams[player_id] = appearance.team_id
            self._last_points[player_id].appendleft(appearance.points)
            if appearance.minutes > 0:
                totals = self._position_points[self._positions[player_id]]
                totals[0] += appearance.points
                totals[1] += 1

        # A match of his team without him counts as 0 points
        for player_id, team_id in self._teams.items():
            if team_id in (match.home_team_id, match.away_team_id) and team_id is not None and player_id not in match.appearances:
                self._last_points[player_id].appendleft(0)

    def _index(self, player_id, averages):
        points = self._last_points[player_id]
        average = averages[self._positions[player_id]]
        if len(points) < MIN_FORM_MATCHES or average <= 0:
            return 1
        return form(points) / average

def daily_values(model, matches, first_day, last_day):
    """Yields (day, {player id: value}) from the day after first_day, the one of the initial values, to last_day."""
    # No match kicks off after 22:00 UTC, so the UTC day is also the day in Spain.
    by_day = defaultdict(list)
    for match in sorted(matches, key = lambda match: match.date):
        by_day[match.date[:10]].append(match)

    day = date.fromisoformat(first_day)
    while day < date.fromisoformat(last_day):
        model.play(by_day.get(day.isoformat(), []))
        model.next_day()
        day += timedelta(days = 1)
        yield day.isoformat(), dict(model.values)
