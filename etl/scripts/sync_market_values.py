"""Daily market values of a season. It has no API requests: it only uses the matches and stats already saved.
Every day is calculated with the matches of the days before, so the whole season can be saved at once and the backend
shows the values of its (simulated) date.

  python -m scripts.sync_market_values              Saves the days that are missing
  python -m scripts.sync_market_values --dry-run    Calculates everything and prints the summary without saving
  python -m scripts.sync_market_values --rebuild    Saves again the whole season (e.g. after changing the formula)"""
import argparse
from datetime import date, timedelta
from statistics import median
from adapters.match_events_adapter import parse_score
from config.competitions import COMPETITIONS, is_relevant_round
from config.market_value import BASE_VALUES, MIN_VALUE
from models.market_value import MarketValue
from repositories.market_value_repository import (
    delete_market_values_from, ensure_market_value_indexes, find_last_market_value_date, find_market_values_on,
    insert_market_values
)
from repositories.match_repository import find_synced_matches
from repositories.player_match_stats_repository import find_stats_by_match
from repositories.player_repository import find_all_players
from repositories.team_repository import find_all_teams
from scripts.init_market_values import _relevant_fixtures, _tables, initial_value_date, strengths_by_team
from services.market_value_model import Appearance, MarketValueModel, PlayedMatch, daily_values
from services.scoring import match_points
from services.team_ratings import TeamRatings

BATCH_SIZE = 10_000
SUMMARY_TOP = 5

def adapt_played_match(match, match_stats, positions):
    """match and match_stats: documents of matches and player_match_stats. Players without position are ignored."""
    appearances = {
        stats["player_id"]: Appearance(
            team_id = stats["team_id"],
            minutes = stats["minutes_played"],
            points = match_points(positions[stats["player_id"]], stats)
        )
        for stats in match_stats if stats["player_id"] in positions
    }
    return PlayedMatch(
        match["date"], match["competition_id"], match["home_team_id"], match["away_team_id"],
        parse_score(match["score_current"]), appearances
    )

def _load_matches(season, positions):
    competitions = {competition["highlightly_id"]: competition for competition in COMPETITIONS}
    stats_by_match = find_stats_by_match()
    return [
        adapt_played_match(match, stats_by_match.get(match["external_id"], []), positions)
        for match in find_synced_matches(season)
        if match["competition_id"] in competitions and is_relevant_round(competitions[match["competition_id"]], match["round"])
    ]

def build_ratings(current_tables, previous_tables):
    previous_positions = {
        row["team_id"]: (row["position"], len(rows)) for rows in previous_tables.values() for row in rows
    }
    league_teams = {competition_id: {row["team_id"] for row in rows} for competition_id, rows in current_tables.items()}
    return TeamRatings(league_teams, previous_positions)

def last_value_date(fixtures, today):
    """Day after the last match of the season, or today while it is being played."""
    last_match = date.fromisoformat(max(fixture["date"][:10] for fixture in fixtures))
    return min(last_match + timedelta(days = 1), today).isoformat()

def print_summary(day, values, names):
    ordered = sorted(values.values())
    at_minimum = sum(1 for value in ordered if value == MIN_VALUE)
    print(f"{day}: {len(ordered)} jugadores, media {sum(ordered) // len(ordered):,} €, mediana {round(median(ordered)):,} €, "
          f"{at_minimum} en el mínimo")
    for player_id in sorted(values, key = values.get, reverse = True)[:SUMMARY_TOP]:
        print(f" - {names[player_id]}: {values[player_id]:,} €")

def save_values(days, first_saved_day):
    """Inserts the values from first_saved_day on, in batches. Returns the number of values saved."""
    batch, saved = [], 0
    for day, values in days:
        if day < first_saved_day:
            continue
        batch += [MarketValue(player_id = player_id, date = day, value = value) for player_id, value in values.items()]
        if len(batch) >= BATCH_SIZE:
            insert_market_values(batch)
            saved += len(batch)
            batch = []
    if batch:
        insert_market_values(batch)
        saved += len(batch)
    return saved

def _with_summaries(days, names):
    """Prints the summary of the first day of every month and of the last day while the days go by."""
    last = None
    for day, values in days:
        if day.endswith("-01"):
            print_summary(day, values, names)
        last = (day, values)
        yield day, values
    if last and not last[0].endswith("-01"):
        print_summary(*last, names)

def run(season, dry_run = False, rebuild = False, today = None):
    fixtures = _relevant_fixtures(season)
    first_day = initial_value_date(fixtures)
    last_day = last_value_date(fixtures, today or date.today())

    initial_values = find_market_values_on(first_day)
    if not initial_values:
        raise RuntimeError(f"Sin valores iniciales del {first_day}, ejecuta primero init_market_values")

    players = find_all_players()
    positions = {player["external_id"]: player["position_group"] for player in players if player.get("position_group") in BASE_VALUES}
    teams = {player["external_id"]: player.get("team_id") for player in players if player["external_id"] in positions}
    initial_values = {player_id: value for player_id, value in initial_values.items() if player_id in positions}

    current_tables, previous_tables = _tables(season), _tables(season - 1)
    strengths = strengths_by_team(current_tables, previous_tables, find_all_teams())
    matches = _load_matches(season, positions)
    model = MarketValueModel(positions, teams, initial_values, strengths, build_ratings(current_tables, previous_tables))
    print(f"{len(matches)} partidos de {len(fixtures)}, {len(initial_values)} jugadores con valor inicial del {first_day}")

    names = {player["external_id"]: player["name"] for player in players}
    days = _with_summaries(daily_values(model, matches, first_day, last_day), names)
    if dry_run:
        total = sum(len(values) for _, values in days)
        print(f"Simulación: {total:,} valores hasta el {last_day}, sin guardar nada")
        return

    ensure_market_value_indexes()
    # The last saved day is saved again, because an interrupted execution may have left it incomplete.
    day_after_initial = (date.fromisoformat(first_day) + timedelta(days = 1)).isoformat()
    first_saved_day = day_after_initial if rebuild else max(day_after_initial, find_last_market_value_date())
    delete_market_values_from(first_saved_day)
    saved = save_values(days, first_saved_day)
    print(f"Valores diarios guardados: {saved:,}, del {first_saved_day} al {last_day}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action = "store_true", help = "calcula y resume sin guardar nada")
    parser.add_argument("--rebuild", action = "store_true", help = "vuelve a guardar toda la temporada")
    arguments = parser.parse_args()
    run(season = 2025, dry_run = arguments.dry_run, rebuild = arguments.rebuild)
