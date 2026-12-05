"""Batches, fridges, alerts, AI insights, notifications and fridge requests.

A batch's status comes from the e-nose model once it has a reading; before that it is the
status recorded in the demo data, or Pending for a batch added in the app.
"""
import uuid
from datetime import date, datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from .auth import current_user
from .docstore import DocStore
from .schemas import ReadingInput

router = APIRouter(tags=["inventory"], dependencies=[Depends(current_user)])

Category = Literal["Meat", "Vegetables", "Fruit"]
BATCH_STATUS = {"Safe": "Fresh", "Warning": "Warning", "Danger": "Spoiled"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def docs(request: Request) -> DocStore:
    return request.app.state.docs


def batch_view(batch: dict) -> dict:
    reading = batch.get("reading")
    if reading and reading.get("status"):
        status, source = BATCH_STATUS[reading["status"]], "ai"
    elif batch.get("recorded_status"):
        status, source = batch["recorded_status"], "recorded"
    else:
        status, source = "Pending", "none"
    return {**batch, "status": status, "status_source": source,
            "fridge_name": f"Fridge {batch['fridge_id']:02d}"}


def all_batches(store: DocStore) -> list[dict]:
    """Newest first."""
    return [batch_view(b) for b in sorted(store.all("batch"), key=lambda b: b["created_at"], reverse=True)]


def apply_reading(store: DocStore, batch: dict, prediction: dict, low_rsl_minutes: float = 240) -> dict:
    """Attach a model result to a batch and raise or clear what follows from it."""
    batch = {**batch, "reading": prediction}
    store.put("batch", batch["serial"], batch)
    serial, name, status = batch["serial"], batch["name"], prediction["status"]
    if status == "Safe":
        store.delete("insight", serial)
        if prediction["rsl_minutes"] < low_rsl_minutes:
            store.put("alert", serial, {
                "id": serial, "kind": "warning", "title": f"Low shelf life · {name}", "subtitle": serial,
                "body": f"Still rated Safe, but only {prediction['rsl_human']} of shelf life left.",
                "at": prediction["timestamp"], "batch": serial, "fridge_id": None})
        else:
            store.delete("alert", serial)
        return batch
    danger = status == "Danger"
    body = ("Signs of spoilage detected. Isolate the batch and arrange a quality inspection." if danger else
            "Quality indicators have changed. Inspect the batch and take appropriate action.")
    store.put("alert", serial, {
        "id": serial, "kind": "spoiled" if danger else "warning",
        "title": f"{'Spoiled batch' if danger else 'Nearing spoilage'} · {name}", "subtitle": serial,
        "body": body, "at": prediction["timestamp"], "batch": serial, "fridge_id": None})

    sensors = prediction["sensors"]
    confidence = prediction.get("confidence")
    certainty = f" with {confidence:.0%} model confidence" if confidence is not None else ""
    happened = (f"The e-nose model rated this reading {status}{certainty} "
                f"(MQ-135 {sensors['Mq-135']:g}, MQ-136 {sensors['Mq-136']:g}, "
                f"{sensors['Temperature']:g}°C, {sensors['Humidity']:g}% humidity). "
                f"Estimated shelf life: {prediction['rsl_human'].lower()}.")
    if prediction.get("out_of_range"):
        happened += (" Caution: " + ", ".join(prediction["out_of_range"]) +
                     " is outside the data the model was trained on.")
    fridge_name = f"Fridge {batch['fridge_id']:02d}"
    weight = batch.get("weight_kg")
    store.put("insight", serial, {
        "id": serial, "severity": "Critical" if danger else "Warning", "at": prediction["timestamp"],
        "title": "Possible spoilage risk" if danger else "Quality is changing",
        "product": name, "batch": serial, "weight": f"{weight:g} kg" if weight else None,
        "location": fridge_name,
        "summary": f"E-nose reading rated {status} in {fridge_name}.",
        "action": "Isolate the batch and inspect now." if danger else "Inspect it and use it first.",
        "happened": happened,
        "why": "Gas released by food can change before you see or smell any difference.",
        "steps": ["Isolate the batch now." if danger else "Move the batch to the front of the queue.",
                  "Check colour, smell and core temperature.",
                  "Record the result below. Ask your quality manager if unsure."],
        "reviewed_by": None, "inspection": None})
    store.put("notification", f"ai-{serial}", {
        "id": f"ai-{serial}", "type": "AI alert", "at": prediction["timestamp"],
        "title": f"{name} rated {BATCH_STATUS[status]}", "detail": f"{serial} · {fridge_name}",
        "insight": serial, "message": "", "read": False})
    return batch


def _fridge_view(fridge: dict, batches: list[dict]) -> dict:
    return {**fridge, "high": fridge["temperature"] > fridge["limit"],
            "batch_count": sum(b["fridge_id"] == fridge["id"] for b in batches)}


def _fridges(store: DocStore, batches: list[dict]) -> list[dict]:
    return [_fridge_view(f, batches) for f in sorted(store.all("fridge"), key=lambda f: f["id"])]


@router.get("/inventory")
def inventory(request: Request):
    store = docs(request)
    batches = all_batches(store)
    newest = lambda kind: sorted(store.all(kind), key=lambda d: datetime.fromisoformat(d["at"]), reverse=True)
    return {"batches": batches, "fridges": _fridges(store, batches), "alerts": newest("alert"),
            "insights": newest("insight"), "notifications": newest("notification"), "synced_at": now_iso()}


class NewBatch(BaseModel):
    serial: str = Field(min_length=3, max_length=40, pattern=r"^[A-Za-z0-9-]+$")
    name: str = Field(min_length=1, max_length=80)
    category: Category
    weight_kg: float = Field(gt=0, le=100000, allow_inf_nan=False)
    received: date
    fridge_id: int


@router.post("/batches", status_code=201)
def add_batch(body: NewBatch, request: Request):
    store = docs(request)
    if not store.get("fridge", str(body.fridge_id)):
        raise HTTPException(422, "That fridge does not exist.")
    name = body.name.strip()
    if not name:
        raise HTTPException(422, "Enter a product name.")
    batch = {**body.model_dump(mode="json"), "serial": body.serial.upper(), "name": name,
             "recorded_status": None, "reading": None, "camera": False, "added_by_user": True,
             "created_at": now_iso()}
    if not store.insert("batch", batch["serial"], batch):
        raise HTTPException(409, "A batch with this serial number already exists.")
    return batch_view(batch)


@router.post("/batches/{serial}/readings", status_code=201)
def add_batch_reading(serial: str, reading: ReadingInput, request: Request):
    store = docs(request)
    batch = store.get("batch", serial.upper())
    if not batch:
        raise HTTPException(404, "Batch not found.")
    result = request.app.state.run_prediction(request, reading)
    request.app.state.store.add(reading.source, {**result, "batch": batch["serial"]})
    return batch_view(apply_reading(store, batch, result, request.app.state.settings.low_rsl_minutes))


@router.post("/notifications/read", status_code=204)
def read_all(request: Request):
    store = docs(request)
    for note in store.all("notification"):
        store.put("notification", note["id"], {**note, "read": True})


@router.post("/notifications/{note_id}/read", status_code=204)
def read_one(note_id: str, request: Request):
    store = docs(request)
    note = store.get("notification", note_id)
    if note:
        store.put("notification", note_id, {**note, "read": True})


class Review(BaseModel):
    inspection: Literal["passed", "failed"] | None = None


@router.post("/insights/{insight_id}/review")
def review(insight_id: str, body: Review, request: Request, user: dict = Depends(current_user)):
    store = docs(request)
    insight = store.get("insight", insight_id)
    if not insight:
        raise HTTPException(404, "Alert not found.")
    insight = {**insight, "reviewed_by": user["name"], "inspection": body.inspection}
    store.put("insight", insight_id, insight)
    return insight


class FridgeRequest(BaseModel):
    category: Category
    capacity_l: Literal[250, 500, 1000]
    location: str = Field(min_length=1, max_length=200)
    email: str = Field(max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    notes: str = Field("", max_length=1000)


@router.post("/fridge-requests", status_code=201)
def request_fridge(body: FridgeRequest, request: Request):
    request_id = uuid.uuid4().hex
    record = {**body.model_dump(), "id": request_id, "status": "Pending company review",
              "created_at": now_iso()}
    docs(request).put("fridge_request", request_id, record)
    return record
