"""Model loading and inference.

Flow: scaler_class -> classifier -> scaler_rsl (+ predicted class if expected) -> regressor.
"""
import logging
import pickle
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

from .config import Settings
from .domain import FEATURES, STATUSES, normalize_status, status_from_tvc

log = logging.getLogger("enose.inference")


class ModelLoadError(RuntimeError):
    pass


@dataclass
class Prediction:
    status: str
    class_id: int
    model_class_index: int
    rsl_minutes: float
    probabilities: dict[str, float] | None


def finalize_rsl(status: str, rsl: float) -> float:
    """Same rule as predict_food_spoilage() in the notebook."""
    if not np.isfinite(rsl):
        raise ValueError("RSL model returned a non-finite value")
    value = max(0.0, float(rsl))
    if status == "Danger" and value < 1.0:
        return 0.0
    return value


# ---------------------------------------------------------------- mock

# Fresh -> spoiled gas readings, read off the notebook's time-series plots. Mock mode only.
# Temperature and humidity show no clear trend there, so the mock ignores them.
MOCK_RANGES = {"Mq-135": (10.0, 300.0), "Mq-136": (110.0, 330.0)}
MOCK_MAX_RSL_MINUTES = 625.0  # spoilage minute 626 minus the first sample at minute 1


class MockPredictor:
    mode = "mock"

    def predict(self, features: dict[str, float]) -> Prediction:
        ratios = [min(max((features[n] - low) / (high - low), 0.0), 1.0)
                  for n, (low, high) in MOCK_RANGES.items()]
        score = sum(ratios) / len(ratios)
        tvc = 2.5 + 4.0 * score  # synthetic TVC, 2.5 .. 6.5
        status = status_from_tvc(tvc)
        rsl = MOCK_MAX_RSL_MINUTES * (5.0 - tvc) / 2.5
        class_id = STATUSES.index(status)
        return Prediction(status, class_id, class_id, finalize_rsl(status, rsl), None)

    def describe(self) -> dict:
        return {"models_loaded": False, "scalers_loaded": {"scaler_class": False, "scaler_rsl": False}}


# ---------------------------------------------------------------- real models

def _read_pickle(path: Path):
    """Pickle files can execute code when loaded: only use files you trained yourself."""
    if not path.is_file():
        raise ModelLoadError(f"Model file not found: {path}")
    try:
        with path.open("rb") as fh:
            return pickle.load(fh)
    except Exception as first_error:
        try:
            import joblib
            return joblib.load(path)
        except Exception:
            raise ModelLoadError(f"Could not load {path.name}: {first_error!r}") from first_error


def _pick(payload: dict, *keys):
    for key in keys:
        if payload.get(key) is not None:
            return payload[key]
    return None


def _unpack(payload, model_keys, scaler_keys, filename):
    """Returns (model, scaler, extras) from a dict payload, a tuple, or a bare estimator."""
    if isinstance(payload, dict):
        model = _pick(payload, *model_keys)
        scaler = _pick(payload, *scaler_keys)
        extras = payload
    elif isinstance(payload, (tuple, list)):
        model = next((o for o in payload if hasattr(o, "predict")), None)
        scaler = next((o for o in payload if hasattr(o, "transform") and not hasattr(o, "predict")
                       and hasattr(o, "n_features_in_")), None)
        extras = {}
    else:
        model, scaler, extras = payload, None, {}
    unread = [k for k in extras if str(k).startswith("scaler")]
    if scaler is None and unread:
        # Running unscaled would give wrong numbers without any error, so stop here.
        raise ModelLoadError(f"{filename} has a scaler under an unknown key: {unread}")
    if model is None or not hasattr(model, "predict"):
        found = list(payload) if isinstance(payload, dict) else type(payload).__name__
        raise ModelLoadError(f"No model with .predict() in {filename} (found: {found}). "
                             "Run scripts/inspect_models.py.")
    return model, scaler, extras


def _resolve_labels(model, extras: dict, override: str) -> tuple[dict[int, str], str]:
    """Maps model class index -> Safe/Warning/Danger."""

    def from_ordered(values, source):
        names = [normalize_status(v) for v in values]
        if all(names):
            return dict(enumerate(names)), source
        # Numeric raw labels (e.g. 0/1/2 or 1/2/3): assume they rise with severity.
        if len(values) == 3 and all(isinstance(v, (int, float, np.number)) for v in values):
            order = sorted(range(3), key=lambda i: values[i])
            return {idx: STATUSES[rank] for rank, idx in enumerate(order)}, source + " (numeric order)"
        raise ModelLoadError(f"Unrecognised class labels from {source}: {list(values)}. Set CLASS_LABELS.")

    if override.strip():
        return from_ordered([v.strip() for v in override.split(",")], "CLASS_LABELS")

    encoder = _pick(extras, "label_encoder", "encoder", "le")
    if encoder is not None and hasattr(encoder, "classes_"):
        return from_ordered(list(encoder.classes_), "label_encoder")

    mapping = _pick(extras, "class_mapping", "label_mapping", "label_map", "class_names", "classes")
    if isinstance(mapping, dict):
        result = {}
        for key, value in mapping.items():
            if isinstance(key, str) and normalize_status(key):      # {"Safe": 0}
                result[int(value)] = normalize_status(key)
            else:                                                   # {0: "Safe"}
                result[int(key)] = normalize_status(value)
        if result and all(result.values()):
            return result, "payload mapping"
        raise ModelLoadError(f"Unrecognised class mapping in payload: {mapping}")
    if mapping is not None:
        return from_ordered(list(mapping), "payload class list")

    classes = getattr(model, "classes_", None)
    if classes is not None and any(isinstance(c, str) for c in classes):
        return from_ordered(list(classes), "model.classes_")

    log.warning("No label mapping found; assuming 0=Safe, 1=Warning, 2=Danger. Verify against the notebook.")
    return dict(enumerate(STATUSES)), "default (UNVERIFIED)"


def _feature_names(scaler, model, extras: dict, *keys) -> list[str] | None:
    names = _pick(extras, *keys)
    if names is None:
        names = getattr(scaler, "feature_names_in_", None)
    if names is None:
        names = getattr(model, "feature_names_in_", None)
    return None if names is None else [str(n) for n in names]


def _row(features: dict[str, float], names: list[str] | None, class_value: float | None = None):
    """Builds a single-row DataFrame in the training column order."""
    if names is None:
        names = list(FEATURES) + (["predicted_class"] if class_value is not None else [])
    values = {}
    unknown = [n for n in names if n not in features]
    for name in names:
        if name in features:
            values[name] = features[name]
        elif class_value is not None and len(unknown) == 1:
            values[name] = class_value
        else:
            raise ValueError(f"Model expects unknown feature(s): {unknown}")
    return pd.DataFrame([values], columns=names)


def _scale(scaler, frame: pd.DataFrame) -> pd.DataFrame:
    if scaler is None:
        return frame
    # Match how the scaler was fitted (with or without column names) to avoid sklearn warnings.
    data = frame if hasattr(scaler, "feature_names_in_") else frame.to_numpy()
    return pd.DataFrame(np.asarray(scaler.transform(data)), columns=frame.columns)


def _model_input(model, frame: pd.DataFrame):
    return frame if getattr(model, "feature_names_in_", None) is not None else frame.to_numpy()


class ModelPredictor:
    mode = "model"

    def __init__(self, class_path: Path, rsl_path: Path, class_labels: str = ""):
        self.class_model, self.scaler_class, class_extras = _unpack(
            _read_pickle(class_path),
            ("model", "class_model", "classifier", "clf", "xgb_model"),
            ("scaler_class", "scaler"), class_path.name)
        self.rsl_model, self.scaler_rsl, rsl_extras = _unpack(
            _read_pickle(rsl_path),
            ("model", "rsl_model", "regressor", "reg", "xgb_model"),
            ("scaler_sensors", "scaler_rsl", "scaler"), rsl_path.name)
        # A scaler may have been saved in the other file.
        if self.scaler_class is None:
            self.scaler_class = rsl_extras.get("scaler_class")
        if self.scaler_rsl is None:
            self.scaler_rsl = class_extras.get("scaler_rsl")

        self.labels, self.label_source = _resolve_labels(self.class_model, class_extras, class_labels)

        keys = ("features", "feature_names", "feature_columns")
        self.class_features = _feature_names(self.scaler_class, self.class_model, class_extras, *keys)
        self.rsl_features = _feature_names(self.scaler_rsl, self.rsl_model, rsl_extras, *keys)

        model_n = getattr(self.rsl_model, "n_features_in_", None)
        scaler_n = getattr(self.scaler_rsl, "n_features_in_", None)
        base = len(FEATURES)
        if scaler_n == base + 1:
            self.class_input = "before_scaling"
        elif model_n == base + 1:
            self.class_input = "after_scaling"
        else:
            self.class_input = "unused"

        # Fail at startup rather than on the first request if shapes or names do not fit.
        try:
            self.predict({"Mq-135": 1.0, "Mq-136": 1.0, "Temperature": 5.0, "Humidity": 50.0})
        except Exception as error:
            raise ModelLoadError(f"Models loaded but a test prediction failed: {error}") from error

    def _rsl_input(self, features: dict[str, float], class_index: int) -> pd.DataFrame:
        names = self.rsl_features
        if self.class_input == "before_scaling":
            return _scale(self.scaler_rsl, _row(features, names, float(class_index)))
        if self.class_input == "unused":
            return _scale(self.scaler_rsl, _row(features, names))
        # Class appended after scaling: scale the sensors alone, then add the class column.
        sensors = [n for n in names if n in features] if names else None
        scaled = _scale(self.scaler_rsl, _row(features, sensors))
        full = names if names and len(names) == len(FEATURES) + 1 else [*scaled.columns, "predicted_class"]
        return _row(scaled.iloc[0].to_dict(), list(full), float(class_index))

    def predict(self, features: dict[str, float]) -> Prediction:
        x_class = _scale(self.scaler_class, _row(features, self.class_features))
        class_input = _model_input(self.class_model, x_class)
        raw = np.asarray(self.class_model.predict(class_input)).ravel()[0]

        classes = getattr(self.class_model, "classes_", None)
        classes = None if classes is None else list(classes)
        if isinstance(raw, str):
            index = classes.index(raw)
        else:
            index = int(raw)
        if index not in self.labels and classes is not None:
            index = classes.index(raw)  # classes_ holds raw labels such as 1/2/3
        status = self.labels.get(index)
        if status is None:
            raise ValueError(f"No status mapped for model class {raw!r}")

        probabilities = None
        if hasattr(self.class_model, "predict_proba"):
            proba = np.asarray(self.class_model.predict_proba(class_input))[0]
            probabilities = {self.labels[i]: round(float(p), 4)
                             for i, p in enumerate(proba) if i in self.labels}

        x_rsl = self._rsl_input(features, index)
        rsl = float(np.asarray(self.rsl_model.predict(_model_input(self.rsl_model, x_rsl))).ravel()[0])
        return Prediction(status, STATUSES.index(status), index,
                          finalize_rsl(status, rsl), probabilities)

    def describe(self) -> dict:
        return {
            "models_loaded": True,
            "scalers_loaded": {"scaler_class": self.scaler_class is not None,
                               "scaler_rsl": self.scaler_rsl is not None},
            "label_mapping": {str(k): v for k, v in sorted(self.labels.items())},
            "label_mapping_source": self.label_source,
            "rsl_class_feature": self.class_input,
        }


def load_predictor(settings: Settings):
    """Returns (predictor | None, error message | None). Never silently falls back to mock."""
    if settings.mock_inference:
        log.warning("MOCK_INFERENCE is on: predictions are heuristic, not from the trained models.")
        return MockPredictor(), None
    try:
        return ModelPredictor(settings.resolve(settings.class_model_path),
                              settings.resolve(settings.rsl_model_path),
                              settings.class_labels), None
    except ModelLoadError as error:
        log.error("%s", error)
        return None, str(error)
