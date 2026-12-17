# CropPredictor — Technical Overview (XGBoost + Nepali UI)

## What it does
User selects a location (map/coords/browser location). The app fetches NASA POWER climate and SoilGrids soil pH, builds 4 tabular features, and ranks 22 crops with a locally stored XGBoost model. Optional district records for Nepal/India are shown separately. No LLM is required.

## Current runtime
- `server/public/`: static UI (Nepali by default, English toggle).
- `server/`: Express + Vercel function (`api/recommend.js`).
- `server/model/model.js`: exported XGBoost trees (stored in repo, not Google Colab).
- `server/inference.js`: JS XGBoost evaluator.
- `src/api/main.py`: optional FastAPI backend using `artifacts/model.joblib`.
- `scripts/train_xgboost.py`: retrains XGBoost and rewrites `server/model/model.js` + artifacts.

## Data + features
Dataset required for training: `data/raw/Crop_recommendation.csv` (2200 rows, 22 crops, 100 each).  
Features: `temperature, humidity, ph, rainfall` (N/P/K ignored).  
Live values:
- NASA POWER: `T2M` annual (°C), `RH2M` annual (%), `PRECTOTCORR` daily mm
- `rainfall = daily * 30.4` (monthly estimate)
- SoilGrids pH `phh2o` 0-5cm; fallback `6.5` (`ph_is_default=true`)

## Model evaluation
Holdout 80/20 stratified split, `random_state=42`, same 4 features (2200 rows / 22 crops):

| Model | Accuracy | Top-5 | Precision (macro) | Recall (macro) | F1 (macro) |
|---|---:|---:|---:|---:|---:|
| Exported repo MLP (old, full CSV) | 0.9400 | 1.0000 | - | - | - |
| MLP 64-32 (sklearn) | 0.9432 | 1.0000 | 0.9456 | 0.9432 | 0.9432 |
| XGBoost 300 trees (benchmark) | 0.9477 | 1.0000 | 0.9487 | 0.9477 | 0.9475 |
| XGBoost 100 trees (shipped) | 0.9545 | 1.0000 | 0.9556 | 0.9545 | 0.9541 |

3-fold CV: MLP acc `0.8964±0.0201`, F1 `0.8954±0.0198`; XGBoost acc `0.9491±0.0074`, F1 `0.9490±0.0074`.

XGBoost performs better and more stably, so the app now uses XGBoost. LLM/Groq/Exa code and UI were removed.

## How XGBoost works
XGBoost = gradient-boosted decision trees. It adds trees sequentially; each tree fits the remaining error (gradient/residual) of the previous ensemble. Final multiclass score = sum of tree leaf scores + base score, then softmax. Key params: `n_estimators`, `max_depth`, `learning_rate`, `subsample`, `colsample_bytree`.

## Nepali UI
- `server/public/index.html` default `lang="ne"` and static text translated.
- `server/public/i18n.js` provides Nepali strings.
- `server/public/app.js` defaults `lang='ne'`; `नेपाली / English` toggle persists in localStorage.
- Crop guides are practical/en-IN style; most interface text is Nepali.

## Limitations
- Trained on 2200 samples from one public dataset; worldwide input coverage ≠ worldwide agronomic validation.
- Temperature outside ~8.83–43.68 °C suppresses climate ranking with a warning.
- Annual averages, not season-specific; rainfall estimate `daily*30.4`.
- No N/P/K, irrigation, local varieties, management, or yield prediction.
- District data for Nepal/India is separate historical area context, not ranking.

## Run / deploy
```sh
npm ci --prefix server
cp server/.env.example server/.env
npm start --prefix server   # http://localhost:3000
npm test --prefix server
```

Vercel: Root Directory = `server`; `server/vercel.json` deploys static UI + `/api/recommend`.

Retrain (needs dataset and Python deps in `requirements.txt`):
```sh
pip install -r requirements.txt
python scripts/train_xgboost.py
npm test --prefix server
```
