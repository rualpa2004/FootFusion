from dataclasses import asdict
from config.database import get_database
from models.market_value import MarketValue

def ensure_market_value_indexes():
    db = get_database()
    db.market_values.create_index([("player_id", 1), ("date", 1)], unique = True)
    db.market_values.create_index([("date", 1)])      # Every value of a day

def save_market_value(market_value: MarketValue):
    db = get_database()
    db.market_values.update_one(
        {"player_id": market_value.player_id, "date": market_value.date},
        {"$set": asdict(market_value)},
        upsert = True
    )

def find_market_values_on(date):
    """{player id: value} of a day."""
    db = get_database()
    return {doc["player_id"]: doc["value"] for doc in db.market_values.find({"date": date}, {"player_id": 1, "value": 1})}

def find_last_market_value_date():
    db = get_database()
    last = db.market_values.find_one({}, {"date": 1}, sort = [("date", -1)])
    return last["date"] if last else None

def delete_market_values_from(date):
    """Deletes the values of a day and of the later ones."""
    db = get_database()
    return db.market_values.delete_many({"date": {"$gte": date}}).deleted_count

def insert_market_values(market_values):
    db = get_database()
    db.market_values.insert_many([asdict(market_value) for market_value in market_values], ordered = False)
