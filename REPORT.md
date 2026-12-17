# CropPredictor — Detailed Report

## 1) What was changed
- Replaced the old MLP/neural-network inference with XGBoost.
- Retrained XGBoost on the Crop Recommendation dataset (2200 rows, 22 crops, 4 features).
- Exported XGBoost trees to `server/model/model.js`; app runs them in Node/Vercel without Python/Google Colab.
- Removed Groq/Exa/LLM code, UI, env vars, and ranking layers.
- Added Nepali UI (default), English toggle, translated labels/messages/about text.
- Optional FastAPI backend now loads `artifacts/model.joblib` (XGBoost).

## 2) Model comparison
Dataset features: `temperature, humidity, ph, rainfall` (N/P/K ignored).  
Holdout: 80/20 stratified split, `random_state=42`.

| Model | Accuracy | Top-5 | Precision (macro) | Recall (macro) | F1 (macro) |
|---|---:|---:|---:|---:|---:|
| Old exported MLP (Node weights) | 0.9400 | 1.0000 | - | - | - |
| MLP 64-32 (sklearn) | 0.9432 | 1.0000 | 0.9456 | 0.9432 | 0.9432 |
| XGBoost 300 trees (benchmark) | 0.9477 | 1.0000 | 0.9487 | 0.9477 | 0.9475 |
| XGBoost 100 trees (shipped) | 0.9545 | 1.0000 | 0.9556 | 0.9545 | 0.9541 |

3-fold stratified CV (same features, random_state=42):
- MLP: accuracy `0.8964 ± 0.0201`, F1(macro) `0.8954 ± 0.0198`
- XGBoost: accuracy `0.9491 ± 0.0074`, F1(macro) `0.9490 ± 0.0074`

Result: XGBoost wins, with a clearer gap in CV. It is now the shipped model.

## 3) Why XGBoost works better here
- Small tabular data with 4 numeric features is a natural fit for tree ensembles.
- Trees split on thresholds (e.g., temperature/rainfall/pH cutoffs) and capture interactions directly.
- Boosting adds weak trees sequentially to correct earlier errors, reducing bias and variance with regularization.
- The MLP works but is more sensitive to initialization/training on this small dataset.

How it works: each class has a set of trees; a sample falls into one leaf per tree; leaf scores are summed with a base score, then softmax converts scores into probabilities.

## 4) Where the model is stored
- Node/Vercel: `server/model/model.js` (exported XGBoost; no Colab needed).
- Python/FastAPI: `artifacts/model.joblib`.
- Training script: `scripts/train_xgboost.py` and `src/models/train.py`.
- Dataset: `data/raw/Crop_recommendation.csv` (placed locally, ignored by git).

## 5) Nepali conversion
- UI default language: Nepali (`<html lang="ne">`, `lang='ne'` in JS).
- Translation files/strings: `server/public/i18n.js`; static HTML text translated.
- Toggle button: `नेपाली / English`, persisted with `localStorage`.
- English can be selected via the toggle; core app still functions.

## 6) Removed LLM/MLP junk
- Deleted: `server/review.js`, `server/search.js`, `server/ranking.js`, `server/crop-map.js`, related tests.
- Removed Groq/Exa/field-setting UI, review notes, comparison panels, web evidence panels, wet-season blend.
- Env now only contains `PORT` and optional `ML_URL` (`server/.env.example`).
- Old Keras/TensorFlow artifacts removed; `requirements.txt` now lists XGBoost + API/data deps.

## 7) Run / test / deploy
```sh
npm ci --prefix server
cp server/.env.example server/.env
npm start --prefix server
npm test --prefix server
```

Vercel: import repo, Root Directory = `server`. No Python or LLM keys needed.

Retrain:
```sh
pip install -r requirements.txt
python scripts/train_xgboost.py
npm test --prefix server
```

## 8) Verification
- `npm test --prefix server`: 15/15 pass.
- Node syntax check on UI files passed.
- XGBoost retrain run printed: accuracy `0.9545`, top5 `1.0`, precision/recall/F1(macro) `0.9556/0.9545/0.9541`.

## 9) Honest pitch line
“We trained and evaluated an XGBoost model on the crop recommendation dataset. It scored about 95% accuracy and 100% top-5 on our held-out split, and we exported it to run directly in the web app without any LLM or external ML service.”
