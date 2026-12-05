import pickle

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sklearn.preprocessing import LabelEncoder, StandardScaler
from xgboost import XGBClassifier, XGBRegressor

from app.config import Settings
from app.domain import FEATURES, format_duration, status_from_tvc
from app.inference import finalize_rsl
from app.main import create_app

FRESH = {"Mq-135": 10, "Mq-136": 120, "Temperature": 32, "Humidity": 85}
MID = {"Mq-135": 130, "Mq-136": 190, "Temperature": 32, "Humidity": 75}
SPOILED = {"Mq-135": 300, "Mq-136": 300, "Temperature": 31.5, "Humidity": 70}


def client_for(tmp_path, **overrides):
    options = {"mock_inference": True, "database_path": str(tmp_path / "t.db"), "class_labels": ""}
    options.update(overrides)
    return TestClient(create_app(Settings(_env_file=None, **options)))


def test_tvc_thresholds():
    assert status_from_tvc(4.0) == "Safe"
    assert status_from_tvc(4.01) == "Warning"
    assert status_from_tvc(4.99) == "Warning"
    assert status_from_tvc(5.0) == "Danger"


def test_format_duration():
    assert format_duration(0) == "No shelf life left"
    assert format_duration(45) == "45 min"
    assert format_duration(135) == "2 h 15 min"
    assert format_duration(1500) == "1 d 1 h"


def test_rsl_rule_matches_notebook():
    assert finalize_rsl("Safe", -3.0) == 0.0
    assert finalize_rsl("Danger", 0.99) == 0.0
    assert finalize_rsl("Danger", 4.06) == 4.06
    assert finalize_rsl("Warning", 0.95) == 0.95


def test_mock_predictions(tmp_path):
    with client_for(tmp_path) as client:
        assert client.get("/health").json()["mode"] == "mock"
        results = [client.post("/predict", json=s).json() for s in (FRESH, MID, SPOILED)]
    assert [r["status"] for r in results] == ["Safe", "Warning", "Danger"]
    assert results[0]["rsl_minutes"] > results[1]["rsl_minutes"] > results[2]["rsl_minutes"] == 0
    assert results[0]["mock"] is True
    assert results[0]["sensors"] == {k: float(v) for k, v in FRESH.items()}


@pytest.mark.parametrize("body", [
    {**FRESH, "Humidity": 101},
    {**FRESH, "Mq-135": -1},
    {**FRESH, "Temperature": "hot"},
    {k: v for k, v in FRESH.items() if k != "Mq-136"},
    {**FRESH, "extra": 1},
])
def test_validation(tmp_path, body):
    with client_for(tmp_path) as client:
        assert client.post("/predict", json=body).status_code == 422


def test_readings_and_history(tmp_path):
    with client_for(tmp_path) as client:
        client.post("/predict", json=FRESH)
        assert client.get("/history").json() == {"items": [], "total": 0}
        assert client.post("/readings", json=FRESH).status_code == 201
        client.post("/readings", json={**SPOILED, "source": "simulation"})
        body = client.get("/history", params={"limit": 1}).json()
    assert body["total"] == 2
    assert body["items"][0]["status"] == "Danger"
    assert body["items"][0]["source"] == "simulation"


def test_missing_models_is_degraded_not_mock(tmp_path):
    with client_for(tmp_path, mock_inference=False,
                    class_model_path=str(tmp_path / "no.pkl")) as client:
        assert client.get("/health").json()["status"] == "degraded"
        assert client.post("/predict", json=FRESH).status_code == 503


def make_models(tmp_path, class_position):
    """Tiny real XGBoost pickles. class_position: before_scaling | after_scaling | unused."""
    rng = np.random.default_rng(0)
    level = rng.uniform(0, 1, 300)
    X = pd.DataFrame({
        "Mq-135": 1 + 330 * level, "Mq-136": 90 + 240 * level,
        "Temperature": 29 + 4 * level, "Humidity": 90 - 25 * level,
    })[FEATURES]
    labels = np.select([level < 0.37, level < 0.62], ["Safe", "Warning"], "Danger")
    encoder = LabelEncoder().fit(labels)  # alphabetical: Danger=0, Safe=1, Warning=2
    y_class = encoder.transform(labels)
    scaler_class = StandardScaler().fit(X)
    clf = XGBClassifier(n_estimators=20, max_depth=3).fit(scaler_class.transform(X), y_class)

    y_rsl = 3000 * (1 - level) - 200  # negative values exercise the clamp
    if class_position == "before_scaling":
        X_rsl = X.assign(spoilage_class=y_class)
        scaler_rsl = StandardScaler().fit(X_rsl)
        Z = scaler_rsl.transform(X_rsl)
    else:
        scaler_rsl = StandardScaler().fit(X)
        Z = scaler_rsl.transform(X)
        if class_position == "after_scaling":
            Z = np.column_stack([Z, y_class])
    reg = XGBRegressor(n_estimators=40, max_depth=3).fit(Z, y_rsl)

    class_path, rsl_path = tmp_path / "class_model.pkl", tmp_path / "rsl_model.pkl"
    class_path.write_bytes(pickle.dumps(
        {"model": clf, "scaler_class": scaler_class, "label_encoder": encoder}))
    rsl_path.write_bytes(pickle.dumps({"model": reg, "scaler_rsl": scaler_rsl}))
    return str(class_path), str(rsl_path)


@pytest.mark.parametrize("class_position", ["before_scaling", "after_scaling", "unused"])
def test_real_model_pipeline(tmp_path, class_position):
    class_path, rsl_path = make_models(tmp_path, class_position)
    with client_for(tmp_path, mock_inference=False,
                    class_model_path=class_path, rsl_model_path=rsl_path) as client:
        health = client.get("/health").json()
        fresh = client.post("/predict", json=FRESH).json()
        spoiled = client.post("/predict", json=SPOILED).json()
    assert health["status"] == "ok", health
    assert health["scalers_loaded"] == {"scaler_class": True, "scaler_rsl": True}
    assert health["rsl_class_feature"] == class_position
    assert health["label_mapping"] == {"0": "Danger", "1": "Safe", "2": "Warning"}
    assert (fresh["status"], fresh["class_id"], fresh["model_class_index"]) == ("Safe", 0, 1)
    assert (spoiled["status"], spoiled["class_id"], spoiled["model_class_index"]) == ("Danger", 2, 0)
    assert fresh["rsl_minutes"] > spoiled["rsl_minutes"] >= 0
    assert fresh["confidence"] == fresh["probabilities"]["Safe"]
    assert fresh["mock"] is False


def test_notebook_payloads_match_notebook_inference(tmp_path):
    """Payload keys and steps copied from 01_food_spoilage_integrated.ipynb (synthetic training data)."""
    rng = np.random.default_rng(1)
    level = rng.uniform(0, 1, 600)
    X = pd.DataFrame({
        "Mq-135": 1 + 540 * level, "Mq-136": 70 + 480 * level,
        "Temperature": rng.uniform(29.3, 33.2, 600), "Humidity": rng.uniform(54, 90, 600),
    })[FEATURES]
    y_class = np.digitize(level, [0.25, 0.4])  # 0 Safe, 1 Warning, 2 Danger
    scaler = StandardScaler().fit(X)
    scaler_rsl = StandardScaler().fit(X)
    clf = XGBClassifier(objective="multi:softmax", num_class=3, n_estimators=30, max_depth=3)
    clf.fit(scaler.transform(X), y_class)
    reg = XGBRegressor(n_estimators=60, max_depth=4)
    reg.fit(np.column_stack([scaler_rsl.transform(X), y_class]), np.clip(625 * (1 - level / 0.4), 0, None))

    class_names = ["Safe", "Warning", "Danger"]
    class_path, rsl_path = tmp_path / "class_model.pkl", tmp_path / "rsl_model.pkl"
    class_path.write_bytes(pickle.dumps({
        "model": clf, "scaler": scaler, "features": list(FEATURES),
        "class_names": class_names, "hyperparameters": {}}))
    rsl_path.write_bytes(pickle.dumps({
        "model": reg, "scaler_sensors": scaler_rsl, "features": list(FEATURES),
        "hyperparameters": {}, "note": "sensors scaled + class"}))

    with client_for(tmp_path, mock_inference=False, class_model_path=str(class_path),
                    rsl_model_path=str(rsl_path)) as client:
        health = client.get("/health").json()
        assert health["scalers_loaded"] == {"scaler_class": True, "scaler_rsl": True}
        assert health["rsl_class_feature"] == "after_scaling"
        assert health["label_mapping"] == {"0": "Safe", "1": "Warning", "2": "Danger"}

        seen = set()
        for row in X.iloc[::20].to_numpy():
            frame = pd.DataFrame([row], columns=FEATURES)
            cls = int(clf.predict(scaler.transform(frame))[0])
            rsl_input = np.column_stack([scaler_rsl.transform(frame), [cls]])
            rsl = max(0.0, float(reg.predict(rsl_input)[0]))
            if class_names[cls] == "Danger" and rsl < 1.0:
                rsl = 0.0
            got = client.post("/predict", json=dict(zip(FEATURES, row.tolist()))).json()
            assert got["status"] == class_names[cls]
            assert got["rsl_minutes"] == pytest.approx(rsl, abs=1e-3)
            seen.add(got["status"])
    assert seen == set(class_names)


def test_unknown_scaler_key_is_rejected(tmp_path):
    class_path, rsl_path = make_models(tmp_path, "unused")
    payload = pickle.loads(open(rsl_path, "rb").read())
    payload["scaler_other"] = payload.pop("scaler_rsl")
    open(rsl_path, "wb").write(pickle.dumps(payload))
    with client_for(tmp_path, mock_inference=False,
                    class_model_path=class_path, rsl_model_path=rsl_path) as client:
        assert "unknown key" in client.get("/health").json()["error"]
