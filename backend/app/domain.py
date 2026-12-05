"""Domain rules shared by mock and model inference."""

FEATURES = ["Mq-135", "Mq-136", "Temperature", "Humidity"]

# Index in this list is the public class_id (ordered by severity).
# Rough min/max of the data the models were trained on.
TRAINING_RANGES = {"Mq-135": (1, 550), "Mq-136": (70, 550), "Temperature": (29, 33.5), "Humidity": (54, 90)}


def out_of_range(features: dict[str, float]) -> list[str]:
    return [name for name, (low, high) in TRAINING_RANGES.items() if not low <= features[name] <= high]


STATUSES = ["Safe", "Warning", "Danger"]

TVC_SAFE_MAX = 4.0     # TVC <= 4.0 is Safe
TVC_DANGER_MIN = 5.0   # TVC >= 5.0 is Danger

_ALIASES = {
    "safe": "Safe", "fresh": "Safe", "good": "Safe",
    "warning": "Warning", "semifresh": "Warning", "moderate": "Warning",
    "danger": "Danger", "spoiled": "Danger", "spoilt": "Danger",
}


def status_from_tvc(tvc: float) -> str:
    if tvc <= TVC_SAFE_MAX:
        return "Safe"
    if tvc < TVC_DANGER_MIN:
        return "Warning"
    return "Danger"


def normalize_status(label) -> str | None:
    key = str(label).strip().lower().replace("-", "").replace("_", "").replace(" ", "")
    return _ALIASES.get(key)


def format_duration(minutes: float) -> str:
    total = int(round(minutes))
    if total <= 0:
        return "No shelf life left"
    days, rest = divmod(total, 1440)
    hours, mins = divmod(rest, 60)
    parts = []
    if days:
        parts.append(f"{days} d")
    if hours:
        parts.append(f"{hours} h")
    if mins and not days:
        parts.append(f"{mins} min")
    return " ".join(parts)
