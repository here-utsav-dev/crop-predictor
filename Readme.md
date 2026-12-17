# Sprout · Crop Predictor (Nepali UI + XGBoost)

Sprout ले स्थानअनुसार बाली सिफारिस दिन्छ। नक्सामा स्थान छानेपछि app ले NASA POWER हावापानी डेटा र SoilGrids माटो pH ल्याउँछ, अनि XGBoost मोडेलले २२ बालीमध्ये उपयुक्त बाली क्रमबद्ध गर्छ। UI नेपाली (default) छ, English toggle पनि छ।

## कसरी काम गर्छ
1. `POST /api/recommend` (`server/recommend.js`) मा `lat, lon` पठाइन्छ।
2. NASA POWER बाट `T2M`, `RH2M`, `PRECTOTCORR` (वार्षिक + मासिक) ल्याइन्छ।
3. SoilGrids बाट माटो pH ल्याइन्छ; नपाएमा `pH=6.5` fallback (`ph_is_default=true`).
4. Features: `temperature, humidity, ph, rainfall = dailyRainfall * 30.4`.
5. स्थानीय XGBoost मोडेल (`server/model/model.js`, `server/inference.js`) ले top crops दिन्छ।
6. नेपाल/भारतका लागि जिल्ला क्षेत्रफल तथ्यांक अलग रूपमा देखाइन्छ (`server/districts.js`).

LLM/Groq प्रयोग हुँदैन। मोडेल repo भित्रै store गरिएको छ (Google Colab होइन)।

## Local run
```sh
cd /home/soul/Desktop/cropPredictor-main
npm ci --prefix server
cp server/.env.example server/.env
npm start --prefix server
# http://localhost:3000
```

Test:
```sh
npm test --prefix server
```

## Env
`server/.env.example`:
- `PORT=3000`
- `ML_URL=` (optional) FastAPI backend प्रयोग गर्न मात्र

कुनै API key आवश्यक छैन (NASA POWER/SoilGrids public)।

## Deploy (Vercel)
- Repo import गर्नुहोस्
- **Root Directory = `server`**
- Deploy (`server/vercel.json` ले static UI + `/api/recommend` handle गर्छ)

## Model (XGBoost)
- Dataset: `data/raw/Crop_recommendation.csv` (2200 rows, 22 classes, balanced)
- Features: `temperature, humidity, ph, rainfall`
- Split: 80/20 stratified, `random_state=42`

| Model | Accuracy | Top-5 | Precision (macro) | Recall (macro) | F1 (macro) |
|---|---:|---:|---:|---:|---:|
| Old MLP (exported) | 0.9400 | 1.0000 | - | - | - |
| MLP 64-32 | 0.9432 | 1.0000 | 0.9456 | 0.9432 | 0.9432 |
| XGBoost (shipped, 100 trees) | 0.9545 | 1.0000 | 0.9556 | 0.9545 | 0.9541 |

3-fold CV: XGBoost F1 `0.9490 ± 0.0074` vs MLP `0.8954 ± 0.0198`.

### XGBoost कसरी काम गर्छ
XGBoost ले decision trees क्रमशः बनाउँछ। पहिलो tree ले prediction गर्छ, अर्को tree ले बाँकी error (gradient/residual) सुधार्छ। सबै tree का leaf score जोडिएर softmax मार्फत probability हुन्छ। यो सानो tabular dataset मा राम्रो काम गर्छ।

## Retrain
```sh
pip install -r requirements.txt
# data/raw/Crop_recommendation.csv राख्नुहोस्
python scripts/train_xgboost.py
npm test --prefix server
```

यसले `server/model/model.js` र `artifacts/` update गर्छ।

## Optional Python API
```sh
pip install -r requirements.txt
python -m uvicorn src.api.main:app --host 127.0.0.1 --port 8000
# server/.env मा ML_URL=http://127.0.0.1:8000
```

## सीमाहरू
- 2200 नमुनाको सार्वजनिक dataset मा तालिम; विश्वव्यापी input उपलब्ध ≠ विश्वव्यापी कृषि प्रमाणिकता।
- वार्षिक औसत प्रयोग हुन्छ (मौसम-विशेष होइन); rainfall `daily*30.4` अनुमान।
- N/P/K, सिंचाइ, स्थानीय जात, व्यवस्थापन, yield modelled छैन।
- तापक्रम दायरा (~8.83–43.68°C) बाहिर चेतावनी देखाइन्छ।
