from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)

class CropScore(BaseModel):
    crop: str
    score: float

class ClimateMonth(BaseModel):
    month: str
    temperatureC: float
    dailyRainMm: float
    humidityPercent: float | None = None

class PredictResponse(BaseModel):
    crops: list[CropScore]
    temperature: float
    humidity: float
    rainfall: float
    ph: float
    ph_is_default: bool
    elevation: float | None = None
    months: list[ClimateMonth] = Field(default_factory=list)
