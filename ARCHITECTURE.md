# Architecture

## Components
- `server/public/` — Nepali-default static UI (Leaflet map, location form, results, crop guide).
- `server/` — Express app and Vercel function (`api/recommend.js`).
- `server/model/model.js` — exported XGBoost model (trees + labels + features), stored in repo.
- `server/inference.js` — runs XGBoost trees in plain JS.
- `server/recommend.js` — validates coords, fetches NASA POWER + SoilGrids, returns ranked crops.
- `server/districts.js` + `server/regions/*.json` — Nepal/India district crop area context.
- `src/` — optional Python API/training (XGBoost).
- `scripts/train_xgboost.py` — retrains and exports model.

## Request flow
1. Browser sends `POST /api/recommend` `{lat, lon}`.
2. Server fetches NASA POWER climatology (`T2M`, `RH2M`, `PRECTOTCORR`).
3. Server fetches SoilGrids pH (`phh2o` 0-5cm mean); fallback `6.5`.
4. Features: `temperature, humidity, ph, rainfall = dailyRainfall * 30.4`.
5. `predictCrops()` evaluates XGBoost trees and returns top 5 crops.
6. District overlay added when point falls inside Nepal/India district polygon.
7. Response rendered in Nepali UI (English toggle available).

## Model
- XGBoost multiclass (`multi:softprob`), 100 trees, depth 4.
- 4 features, 22 crop labels.
- Trained on `data/raw/Crop_recommendation.csv` (2200 rows, balanced).
- Exported as JSON trees for dependency-free Node/Vercel inference.

## External services
- NASA POWER (climate) — public.
- SoilGrids (soil pH) — public.
- No LLM/API key required.
