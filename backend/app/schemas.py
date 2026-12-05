from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Status = Literal["Safe", "Warning", "Danger"]


class SensorInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    mq135: float = Field(alias="Mq-135", gt=0, le=10000, allow_inf_nan=False)
    mq136: float = Field(alias="Mq-136", gt=0, le=10000, allow_inf_nan=False)
    temperature: float = Field(alias="Temperature", ge=-50, le=100, allow_inf_nan=False)
    humidity: float = Field(alias="Humidity", ge=0, le=100, allow_inf_nan=False)

    def features(self) -> dict[str, float]:
        return {"Mq-135": self.mq135, "Mq-136": self.mq136,
                "Temperature": self.temperature, "Humidity": self.humidity}


class ReadingInput(SensorInput):
    source: Literal["manual", "simulation", "sensor"] = "manual"


class PredictionOut(BaseModel):
    status: Status
    class_id: int
    model_class_index: int
    rsl_minutes: float
    rsl_human: str
    confidence: float | None
    probabilities: dict[str, float] | None
    sensors: dict[str, float]
    timestamp: datetime
    mock: bool
    out_of_range: list[str] = []


class ReadingOut(PredictionOut):
    id: int
    source: str


class HistoryOut(BaseModel):
    items: list[ReadingOut]
    total: int
