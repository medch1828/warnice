"""Demo inventory, using the names and values shown in the Figma design."""
from datetime import datetime, timedelta, timezone

from .docstore import DocStore

FRIDGES = [
    {"id": 1, "name": "Fridge 01", "category": "Meat", "temperature": 2.4, "humidity": 88, "limit": 4.0},
    {"id": 2, "name": "Fridge 02", "category": "Vegetables", "temperature": 7.8, "humidity": 91, "limit": 5.0},
    {"id": 3, "name": "Fridge 03", "category": "Fruit", "temperature": 4.0, "humidity": 87, "limit": 5.0},
]

# serial, name, category, fridge, recorded status, weight, received
NAMED = [
    ("VG-2026-044", "Spinach", "Vegetables", 2, "Spoiled", 12, "2026-12-01"),
    ("FR-2026-043", "Red apples", "Fruit", 3, "Fresh", None, None),
    ("MT-2026-042", "Chilled chicken", "Meat", 1, "Fresh", None, None),
    ("MT-2026-041", "Beef", "Meat", 1, "Warning", None, None),
    ("VG-2026-045", "Carrots", "Vegetables", 2, "Fresh", None, None),
    ("VG-2026-046", "Cucumbers", "Vegetables", 2, "Fresh", None, None),
]
OTHERS = [
    ("Meat", 1, "MT", ["Lamb chops", "Turkey breast", "Minced beef", "Veal cutlets", "Duck legs", "Sausages"]),
    ("Vegetables", 2, "VG", ["Lettuce", "Broccoli", "Bell peppers", "Courgettes", "Tomatoes",
                             "Green beans", "Cauliflower"]),
    ("Fruit", 3, "FR", ["Pears", "Strawberries", "Grapes", "Oranges", "Kiwis"]),
]
OTHER_STATUS = {"Broccoli": "Warning", "Courgettes": "Warning", "Strawberries": "Warning",
                "Lettuce": "Spoiled"}

# The one batch with e-nose values: these go through the model at startup.
SPINACH_SENSORS = {"Mq-135": 300.0, "Mq-136": 300.0, "Temperature": 7.8, "Humidity": 91.0}


def seed_inventory(store: DocStore) -> bool:
    if store.all("fridge"):
        return False
    now = datetime.now(timezone.utc)
    local = datetime.now().astimezone()

    def day_at(days_ago: int, hour: int, minute: int) -> str:
        return (local - timedelta(days=days_ago)).replace(
            hour=hour, minute=minute, second=0, microsecond=0).isoformat()

    for fridge in FRIDGES:
        store.put("fridge", str(fridge["id"]),
                  {**fridge, "connected": True, "read_at": (now - timedelta(minutes=1)).isoformat()})

    rows = list(NAMED)
    for category, fridge, prefix, names in OTHERS:
        rows += [(f"{prefix}-2026-{31 + i:03d}", name, category, fridge,
                  OTHER_STATUS.get(name, "Fresh"), None, None) for i, name in enumerate(names)]
    for order, (serial, name, category, fridge, status, weight, received) in enumerate(rows):
        store.put("batch", serial, {
            "serial": serial, "name": name, "category": category, "fridge_id": fridge,
            "weight_kg": weight, "received": received, "recorded_status": status,
            "reading": None, "camera": serial == "VG-2026-044", "added_by_user": False,
            "created_at": (now - timedelta(days=3, minutes=order)).isoformat()})

    for alert in [
        {"id": "VG-2026-044", "kind": "spoiled", "title": "Spoiled batch · Spinach", "subtitle": "VG-2026-044",
         "body": "Signs of spoilage detected. Isolate the batch and arrange a quality inspection.",
         "at": (now - timedelta(minutes=5)).isoformat(), "batch": "VG-2026-044", "fridge_id": None},
        {"id": "fridge-2", "kind": "temperature", "title": "High temperature · Fridge 02",
         "subtitle": "VG-2026-044 · Affected batch",
         "body": "7.8°C is above the 5°C limit. Check the door and cooling system.",
         "at": (now - timedelta(minutes=12)).isoformat(), "batch": "VG-2026-044", "fridge_id": 2},
        {"id": "MT-2026-041", "kind": "warning", "title": "Nearing spoilage · Beef", "subtitle": "MT-2026-041",
         "body": "Quality indicators have changed. Inspect the batch and take appropriate action.",
         "at": (now - timedelta(minutes=25)).isoformat(), "batch": "MT-2026-041", "fridge_id": None},
    ]:
        store.put("alert", alert["id"], alert)

    for insight in [
        {"id": "P-1093", "severity": "Critical", "at": day_at(0, 8, 42), "title": "Possible spoilage risk",
         "product": "Poultry — Whole chicken", "batch": "P-1093", "weight": "260 kg", "location": "Cold Room 3",
         "summary": "Kept above 4°C for 3 hours in Cold Room 3.",
         "action": "Move to Cold Room 1 and inspect now.",
         "happened": "Cold Room 3 was above 4°C for 3 hours (highest 5.9°C). This batch was inside the whole time.",
         "why": "Poultry spoils quickly when warm. Bacteria can grow before you see or smell any change.",
         "steps": ["Move the batch to Cold Room 1 now.", "Check colour, smell and core temperature.",
                   "Record the result below. Ask your quality manager if unsure."],
         "peak": "Highest recorded: 5.9°C."},
        {"id": "L-0772", "severity": "Warning", "at": day_at(0, 7, 15), "title": "Expires in 2 days",
         "product": "Lamb — Leg", "batch": "L-0772",
         "summary": "180 kg still in stock. Expiry 06 Dec.",
         "action": "Sell or ship first. Inspect before dispatch."},
        {"id": "B-2474", "severity": "Warning", "at": day_at(0, 6, 50), "title": "Cold Room 3 too warm",
         "product": "Beef — Ribs", "batch": "B-2474",
         "summary": "Batch is in a room at 5.8°C (safe 0–4°C).", "action": "Check the door and cooling unit.",
         "advice": "Check the door and cooling unit. Inspect the batch after the temperature warning."},
        {"id": "B-2481", "severity": "Normal", "at": day_at(1, 18, 2), "title": "Inspection passed",
         "product": "Beef — Chuck", "batch": "B-2481",
         "summary": "Colour, smell and temperature recorded as normal.",
         "action": "Nothing needed. For your records."},
    ]:
        store.put("insight", insight["id"], {"reviewed_by": None, "inspection": None, **insight})

    for note in [
        {"id": "n1", "type": "Temperature alert", "at": day_at(0, 9, 42), "title": "Cold Room 3 at 5.8°C",
         "detail": "Above the safe range for 47 min.", "insight": None,
         "message": "Temperature alert. Above the safe range for 47 min. Check the room and cooling system."},
        {"id": "n2", "type": "Expiry reminder", "at": day_at(0, 7, 15), "title": "Lamb L-0772 expires in 2 days",
         "detail": "180 kg left in Cold Room 1.", "insight": "L-0772", "message": ""},
        {"id": "n3", "type": "Inspection reminder", "at": day_at(0, 7, 0), "title": "Inspect Beef B-2474 today",
         "detail": "Due after the temperature warning.", "insight": "B-2474", "message": ""},
        {"id": "n4", "type": "Inspection reminder", "at": day_at(1, 18, 2), "title": "Inspection passed — B-2481",
         "detail": "Recorded by Yacine M.", "insight": "B-2481", "message": ""},
        {"id": "n5", "type": "System", "at": day_at(1, 11, 30), "title": "Sensor T-03 battery at 82%",
         "detail": "No action needed yet.", "insight": None,
         "message": "System update. No action needed yet."},
        {"id": "n6", "type": "Expiry reminder", "at": day_at(1, 0, 1), "title": "Beef B-2466 has expired",
         "detail": "120 kg moved to the expired list.", "insight": None,
         "message": "Expiry reminder. 120 kg moved to the expired list."},
    ]:
        store.put("notification", note["id"], {"read": False, **note})
    return True
