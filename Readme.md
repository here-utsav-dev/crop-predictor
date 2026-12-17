# Sprout · Crop Predictor

Nepali/English crop recommendation web app (toggle in UI). Select a location, fetch live NASA POWER climate + SoilGrids pH, and rank 22 crops using a local XGBoost model.

## How it works
1. `POST /api/recommend` with `{lat, lon}`.
2. Fetch NASA POWER climate (`T2M`, `RH2M`, `PRECTOTCORR`).
3. Fetch SoilGrids soil pH (`phh2o` 0-5cm), fallback `6.5`.
4. Features: `temperature, humidity, ph, rainfall = dailyRainfall * 30.4`.
5. XGBoost model (`server/model/model.js`) ranks top crops.
6. Nepal/India district crop-area context shown separately when available.

No LLM/API key required. Model is stored in the repo (not Colab).

## Run locally
```sh
npm ci --prefix server
cp server/.env.example server/.env
npm start --prefix server
# http://localhost:3000
```

## Test
```sh
npm test --prefix server
```

## Env
`server/.env.example`
- `PORT=3000`
- `ML_URL=` optional FastAPI backend

## Deploy (Vercel)
- Import repo in Vercel
- Set **Root Directory** to `server`
- Deploy (no env vars needed)

## Model
- Dataset: Crop Recommendation (2200 rows, 22 classes)
- Features: temperature, humidity, ph, rainfall
- Split: 80/20 stratified, random_state=42

| Model | Accuracy | Top-5 | Precision (macro) | Recall (macro) | F1 (macro) |
|---|---:|---:|---:|---:|---:|
| Old MLP | 0.9400 | 1.0000 | - | - | - |
| MLP 64-32 | 0.9432 | 1.0000 | 0.9456 | 0.9432 | 0.9432 |
| XGBoost (shipped) | 0.9545 | 1.0000 | 0.9556 | 0.9545 | 0.9541 |

3-fold CV F1 (macro): XGBoost `0.9490 ± 0.0074` vs MLP `0.8954 ± 0.0198`.

## Retrain
```sh
pip install -r requirements.txt
# place data/raw/Crop_recommendation.csv
python scripts/train_xgboost.py
npm test --prefix server
```

## Limits
- Small public dataset (2200 samples); global inputs do not mean global agronomic validation.
- Annual averages, not season-specific; rainfall is `daily*30.4` estimate.
- No N/P/K, irrigation, variety, management, or yield modeling.
- Out-of-range annual temperature (~8.83–43.68°C) shows warning.
