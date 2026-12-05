import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from . import auth, inventory
from .config import Settings
from .docstore import DocStore
from .domain import format_duration, out_of_range
from .inference import load_predictor
from .schemas import HistoryOut, PredictionOut, ReadingInput, ReadingOut, SensorInput
from .seed import SPINACH_SENSORS, seed_inventory
from .storage import ReadingStore

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("enose.api")


def predict_features(predictor, features: dict[str, float]) -> dict:
    result = predictor.predict(features)
    probabilities = result.probabilities
    return {
        "status": result.status,
        "class_id": result.class_id,
        "model_class_index": result.model_class_index,
        "rsl_minutes": result.rsl_minutes,
        "rsl_human": format_duration(result.rsl_minutes),
        "confidence": probabilities.get(result.status) if probabilities else None,
        "probabilities": probabilities,
        "sensors": features,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "mock": predictor.mode == "mock",
        "out_of_range": out_of_range(features),
    }


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.predictor, app.state.load_error = load_predictor(settings)
        database = settings.resolve(settings.database_path)
        app.state.settings = settings
        app.state.store = ReadingStore(database)
        app.state.docs = DocStore(database)
        auth.seed_user(app.state.docs, settings)
        if seed_inventory(app.state.docs) and app.state.predictor:
            batch = app.state.docs.get("batch", "VG-2026-044")
            result = predict_features(app.state.predictor, SPINACH_SENSORS)
            app.state.docs.put("batch", batch["serial"], {**batch, "reading": result})
        yield

    app = FastAPI(title="E-Nose Food Spoilage API", version="1.0.0", lifespan=lifespan)
    app.add_middleware(CORSMiddleware,
                       allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
                       allow_methods=["*"], allow_headers=["*"])

    def run_prediction(request: Request, sensors: SensorInput) -> dict:
        predictor = request.app.state.predictor
        if predictor is None:
            raise HTTPException(503, f"Models are not loaded: {request.app.state.load_error}")
        try:
            return predict_features(predictor, sensors.features())
        except Exception:
            log.exception("Inference failed")
            raise HTTPException(500, "Inference failed. See server logs.")

    app.state.run_prediction = run_prediction
    app.include_router(auth.router)
    app.include_router(inventory.router)

    @app.get("/health")
    def health(request: Request):
        predictor = request.app.state.predictor
        info = {"status": "ok" if predictor else "degraded",
                "mode": "mock" if settings.mock_inference else "model",
                "error": request.app.state.load_error}
        info.update(predictor.describe() if predictor else
                    {"models_loaded": False,
                     "scalers_loaded": {"scaler_class": False, "scaler_rsl": False}})
        return info

    @app.post("/predict", response_model=PredictionOut)
    def predict(sensors: SensorInput, request: Request):
        return run_prediction(request, sensors)

    @app.post("/readings", response_model=ReadingOut, status_code=201)
    def create_reading(reading: ReadingInput, request: Request):
        result = run_prediction(request, reading)
        reading_id = request.app.state.store.add(reading.source, result)
        return {**result, "id": reading_id, "source": reading.source}

    @app.get("/history", response_model=HistoryOut)
    def history(request: Request, limit: int = Query(50, ge=1, le=500)):
        items, total = request.app.state.store.recent(limit)
        return {"items": items, "total": total}

    return app


app = create_app()
