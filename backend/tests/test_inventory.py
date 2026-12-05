from app.domain import out_of_range
from tests.test_api import FRESH, SPOILED, client_for

ACCOUNT = {"email": "quality@rasd.app", "password": "Test-pass-1"}
NEW_BATCH = {"serial": "VG-2026-049", "name": "Fresh tomatoes", "category": "Vegetables",
             "weight_kg": 18, "received": "2026-12-04", "fridge_id": 2}


def signed_in(client):
    token = client.post("/auth/sign-in", json=ACCOUNT).json()["token"]
    client.headers["Authorization"] = f"Bearer {token}"
    return client


def make(tmp_path, **extra):
    return client_for(tmp_path, demo_password=ACCOUNT["password"], **extra)


def batch(client, serial):
    return next(b for b in client.get("/inventory").json()["batches"] if b["serial"] == serial)


def test_training_range_flag():
    assert out_of_range(FRESH) == []
    assert out_of_range({**FRESH, "Temperature": 4}) == ["Temperature"]


def test_inventory_needs_sign_in(tmp_path):
    with make(tmp_path) as client:
        assert client.get("/inventory").status_code == 401
        assert client.post("/auth/sign-in", json={**ACCOUNT, "password": "wrong"}).status_code == 401
        assert signed_in(client).get("/inventory").status_code == 200


def test_seed_matches_design(tmp_path):
    with make(tmp_path) as client:
        data = signed_in(client).get("/inventory").json()
    statuses = [b["status"] for b in data["batches"]]
    assert [statuses.count(s) for s in ("Fresh", "Warning", "Spoiled")] == [18, 4, 2]
    assert [f["batch_count"] for f in data["fridges"]] == [8, 10, 6]
    assert [b["name"] for b in data["batches"][:4]] == ["Spinach", "Red apples", "Chilled chicken", "Beef"]
    assert len(data["alerts"]) == 3
    assert len(data["insights"]) == 4


def test_new_batch_gets_status_from_model(tmp_path):
    with make(tmp_path) as client:
        signed_in(client)
        assert client.post("/batches", json=NEW_BATCH).json()["status"] == "Pending"
        assert client.post("/batches", json=NEW_BATCH).status_code == 409
        url = "/batches/VG-2026-049/readings"
        assert client.post(url, json=SPOILED).json()["status"] == "Spoiled"
        data = client.get("/inventory").json()
        assert any(a["batch"] == "VG-2026-049" for a in data["alerts"])
        assert data["insights"][0]["id"] == "VG-2026-049"
        assert client.get("/history").json()["total"] == 1
        assert client.post(url, json=FRESH).json()["status"] == "Fresh"
        assert not any(a["batch"] == "VG-2026-049" for a in client.get("/inventory").json()["alerts"])


def test_review_and_fridge_request(tmp_path):
    with make(tmp_path) as client:
        signed_in(client)
        reviewed = client.post("/insights/P-1093/review", json={"inspection": "passed"}).json()
        assert (reviewed["reviewed_by"], reviewed["inspection"]) == ("Karim B.", "passed")
        body = {"category": "Vegetables", "capacity_l": 500, "location": "Dock", "email": "a@b.co"}
        assert client.post("/fridge-requests", json=body).json()["status"] == "Pending company review"
        assert client.post("/fridge-requests", json={**body, "email": "no"}).status_code == 422


def test_password_reset(tmp_path):
    with make(tmp_path) as client:
        assert client.post("/auth/forgot", json={"email": ACCOUNT["email"]}).json()["preview_token"] is None
    with make(tmp_path, prototype_password_reset=True) as client:
        token = client.post("/auth/forgot", json={"email": ACCOUNT["email"]}).json()["preview_token"]
        assert client.post("/auth/reset", json={"token": token, "password": "weak"}).status_code == 422
        assert client.post("/auth/reset", json={"token": token, "password": "Another-pass-2"}).status_code == 204
        assert client.post("/auth/reset", json={"token": token, "password": "Another-pass-3"}).status_code == 400
        assert client.post("/auth/sign-in", json=ACCOUNT).status_code == 401
        assert client.post("/auth/sign-in", json={**ACCOUNT, "password": "Another-pass-2"}).status_code == 200
