# Development log

[Technical architecture](ARCHITECTURE.md) · [Implementation history](#current-architecture) · [Ranking example](#worked-ranking-example) · [Production checks](#production-checks) · [Setup](Readme.md)

## 2026-11-15: Chitwan climate check and Express proxy

Queried NASA POWER climatology at latitude 27.60, longitude 84.35.
Monthly RH2M (%): JAN 46.83, FEB 40.32, MAR 31.76, APR 28.36,
MAY 39.47, JUN 57.43, JUL 79.69, AUG 82.87, SEP 82.90,
OCT 71.78, NOV 59.50, DEC 51.88. ANN: 56.17.

July–September are humid while the dry months lower the annual value.
June is lower than the proposed 75–85% range. These results support a
seasonal explanation for the annual value, but do not validate rice recommendations.
Annual climate averages vs. growing-season training data remains a model
limitation; its effect on rice recommendations is an untested hypothesis.

NASA geometry coordinates were [84.35, 27.60, 357.81], including elevation.
The prediction handler omitted elevation from its returned dictionary, causing
Pydantic to use the schema's null default. It now returns the fetched elevation;
two-coordinate responses safely yield null. Elevation is not a model feature.

Added POST /api/recommend in Express with ML_URL configuration, a 20-second
timeout, upstream JSON/status passthrough, and 503 on transport failure.

## 2026-11-15: Submission audit and Vercel preparation

Verified the GitHub repository opens without cookies or credentials. Expanded
the README with a project description, fresh setup instructions, optional
Python training instructions, and limitations. Added missing FastAPI, Pydantic,
and Uvicorn dependencies to the Python dependency file.

Exported the existing trained dense model and scaler for Node inference.
Across all 2,200 local dataset rows, the top crop matched Keras; the largest
absolute probability difference was 0.000001633. Six Keras reference cases
are saved for automated tests. The original Python API remains available.

The Vercel build includes static frontend assets, Leaflet, a Node prediction
function, and exported model weights. No separate Python hosting is required.
A fresh source copy passed npm ci, all 11 tests, and the frontend build.
The training CSV is not shipped, so retraining still needs that external file.

A temporary anonymous Vercel deployment reached READY. Requests from this
environment received a Vercel edge 403, so public access and remote predictions
remain unverified. The deployment must be claimed in the owner's Vercel account
and checked in a private window before it qualifies as a lasting public demo.

## 2026-12-12 · Investigating inaccurate local results

Pokhara exposed a gap in the original design. A user expected rice and saw
maize and pigeon pea. The network received four environmental measurements.
Two places with identical measurements necessarily produced identical scores,
even if farmers used different irrigation systems or planted different crops.

We split the question into three parts.

- **Which crops resemble the training examples?** Run the trained network
  with annual conditions and check whether a distinct wet season changes the result.
- **What grows nearby?** Show district records, mapped area and links to local
  reports with their coverage and dates.
- **What might work on this particular site?** Allow field context, ask Groq
  for an independent shortlist, and give the grower practical checks.

For [Pokhara at 28.21, 83.99](reports/district-comparison.csv), the December
check matched Kaski. Rice led the six tracked cereals with 16,590 hectares
and also led that run's recommendations. This explains why rice was plausible.
A different point, field setting or search result can still change the ranking.
There is no rule forcing rice into first place for Pokhara.

### What the geographic checks established

| Historical run | Finding | Remaining question |
| --- | --- | --- |
| [51 coordinates](reports/README.md) | All returned five distinct crops and twelve climate months. Only nine received a soil pH estimate. | How much did fallback pH affect the order? |
| [13 district comparisons](reports/district-comparison.csv) | Nine Groq reviews completed, three fell back and Jomsom was outside the training temperature range. | Do the district totals represent the selected field and season? |
| [12 international locations](reports/international.md) | After adding the global map, 11 reviews completed. Cần Thơ and Niigata changed from millet to rice. Winnipeg triggered the temperature guard. | Would independent field records support those changes? |

These are snapshots of different versions. Reusing district records as the
answer key would overstate accuracy. A stronger evaluation would freeze a
version, reserve independent site and season observations, and compare the
annual, seasonal and combined rankings on exactly the same cases. Report
top-one and top-five matches alongside abstentions and missing data.

## 2026-12-15 · From a map pin to a growing guide

### Current architecture

The browser calls one JSON endpoint. The default production path runs the
exported model in Node. Training happens separately in Python. The regional
data ships as files, so a production request needs no SQL server.

~~~mermaid
flowchart TD
  UI[Browser and Leaflet] -->|POST /api/recommend| API{Runtime}
  API -->|Vercel| Node[Node recommend]
  API -->|Local Express default| Node
  API -->|Express with ML_URL| Python[FastAPI /predict]
  Node --> Climate[NASA POWER and SoilGrids]
  Climate --> JS[Exported neural network]
  JS --> Review[Range check and seasonal comparison]
  Python --> Review
  API --> Search[Optional Exa search]
  Files[District polygons and nearby places] --> Search
  Search --> AI[Optional Groq review]
  Review --> AI
  Review --> Rank[Merge ranked lists]
  AI --> Rank
  Grid[MapSPAM area grid] --> Rank
  Files --> District[Separate district comparison]
  District --> Results[Results and growing guides]
  Rank --> Results
  Results --> UI
~~~

The diagram shows the normal flow. The temperature guard can suppress the
ranking entirely. Search starts while climate data is loading, so it can
already be in flight when the guard takes effect.

### Training and model export

1. [Preprocessing](src/features/preprocess.py) reads the external CSV with
   pandas. Feature order is temperature, humidity, pH, rainfall. LabelEncoder
   maps crop names to class indices. A stratified 80/20 split uses seed 42.
   StandardScaler learns means and scales from the training partition only.
   Joblib and JSON files preserve the scaler, encoder and feature order.
2. [The MLP](src/models/mlp.py) takes four features, applies 64 ReLU units,
   20% dropout, 32 ReLU units and a softmax across 22 crop classes. The
   standalone five-input demonstration in that file prints a different model.
   [Training](src/models/train.py) derives the actual dimensions from the data.
3. TensorFlow and NumPy use seed 42. Adam minimizes sparse categorical
   cross-entropy with batches of 32. Keras reserves 15% of the training
   partition for validation. Training runs up to 500 epochs and restores the
   best weights after 15 epochs without validation loss improvement. The
   held-out evaluation measures accuracy and top-five accuracy.
4. [Export](scripts/export_model.py) packages labels, scaling parameters,
   weights and biases into [model.js](server/model/model.js).
   [Node inference](server/inference.js) computes each standardized input as
   `(value - mean) / scale`, then evaluates the dense layers. ReLU clips
   negatives to zero. Softmax subtracts the largest logit before exponentiation
   to avoid overflow. Dropout is inactive during inference.

The November parity check measured agreement between two implementations.
It cannot establish the chance of a successful harvest. Retraining requires
the external CSV, a fresh export and a review of the saved reference cases.

### Request lifecycle and failure handling

A reproducible request against a running local server uses Chitwan and an
optional irrigated lowland setting.

~~~sh
curl -sS http://localhost:3000/api/recommend \
  -H 'Content-Type: application/json' \
  -d '{"lat":27.60,"lon":84.35,"field":"irrigated-lowland"}'
~~~

[Express](server/app.js) serves local assets and routes requests.
With `ML_URL` set, it forwards the coordinates to [FastAPI](src/api/main.py)
with a 20-second timeout and reviews successful responses in Node.
The [Vercel handler](server/api/recommend.js) calls [recommend](server/recommend.js)
directly. Its coordinate checks require finite numbers within ±90° latitude
and ±180° longitude.

| Input or event | Handling |
| --- | --- |
| NASA POWER climatology | Read annual T2M in °C, RH2M in percent and PRECTOTCORR in mm/day. Multiply daily rain by 30.4 for the monthly estimate. Keep elevation when supplied. Solar radiation is requested but unused by the model. |
| Missing climate | Invalid coordinates or missing annual values return 422. An upstream climate failure or 11-second timeout returns 502. |
| SoilGrids | Query mean pH in water at 0–5 cm. Divide by the published scale factor. After failure, missing values or a five-second timeout, use 6.5 and set `ph_is_default`. Groq receives no assumed pH. |
| Temperature outside approximately 8.83–43.68 °C | Suppress climate suggestions and Groq review. Keep available district records and a warning. This guard uses annual temperature only. |
| Unexpected service error | Return 503. Inspect server logs for the failing dependency before changing the ranking. |

### Wet-season comparison

Annual humidity can hide a short monsoon. With twelve valid months,
[wetSeason](server/inference.js) multiplies daily rain by month length
(including 28.25 days for February). It tests every consecutive three-month
window, including windows crossing December. If total rainfall is zero or
the wettest quarter holds less than half the year's rain, retain annual scores.

Otherwise, run the network separately for each of the three months. For
each crop, blend its annual score with the mean of its three monthly scores.
With 70% of yearly rain in that quarter, the weights are 30% annual and 70%
seasonal. Keep the annual list for comparison. This heuristic identifies
concentrated rainfall. It cannot determine the farmer's planting date.

### Geographic evidence and storage

- [District lookup](server/districts.js) caches polygon bounding boxes,
  rejects distant candidates, then uses ray crossing on the outer ring and
  excludes holes. It orders positive areas by hectares. Nepal covers 77
  districts and six cereals in 2024/25. India covers 582 matched districts
  and 17 crops averaged over 2020–21 through 2022–23. Simplified boundaries
  and incomplete crop coverage matter near district edges.
- [Place lookup](server/places.js) finds a landmark within approximately
  15 km, adjusting longitude distance by latitude and wrapping at the date
  line. A matched Nepalese or Indian district constrains the country.
  A nearby city name helps form a query but does not prove municipal membership.
- [The grid builder](scripts/build_crop_map.py) combines 3 × 3 MapSPAM 2020
  cells into 0.25° cells. All 46 bands contribute to total physical area.
  Twenty crops can be matched directly. Cells need 100 mapped hectares.
  Keep up to five matched crops with at least 1% share. Rounded shares can
  add to less than 100% because other crops are omitted.
- [The grid reader](server/crop-map.js) decompresses a local file with a
  crop index and ten bytes per cell. Each pair stores a crop ID and percent.
  The value describes nearby agriculture in 2020. It cannot identify the
  crop currently growing under the pin.

See [data sources, licenses and rebuild instructions](server/regions/README.md),
[build_regions.py](scripts/build_regions.py) and [build_places.py](scripts/build_places.py).
The adapted MapSPAM grid carries CC BY-SA 4.0 attribution.

### Live search and Groq review

[Search](server/search.js) runs when a server-side Groq key is present and
`LIVE_SEARCH` is enabled. It sends place names and an agricultural query to
Exa's hosted MCP tool over JSON-RPC. It requests six results with a seven-second
timeout. The parser handles JSON and server-sent event frames, normalizes
accents and case, checks HTTPS links, removes duplicate URLs and requires a
local name match. It keeps up to five excerpts of at most 1,050 characters.

[Review](server/review.js) sends Groq a sorted catalogue of 36 guide crops,
climate, monthly values, available elevation, measured or estimated soil pH
when supplied by SoilGrids, field context and retrieved excerpts. It omits
exact coordinates and report URLs from the review payload. NASA and SoilGrids
receive coordinates. Locality can still be inferred from report text.

The default model is `openai/gpt-oss-120b`. The request uses temperature zero,
a 4,096-token completion limit and a ten-second timeout. Supported GPT-OSS
models use a strict JSON schema. Other configured models use JSON object mode.
Groq ranks independently without seeing the network's order.

The server requires five distinct catalogue entries and at least one usable
rationale. It filters individual advice fields for length, numbers, calendar
terms and chemical recommendations. A citation must resolve to a retrieved
source ID and pass a crop alias or literal non-Latin term check. A text
match cannot establish the accuracy of a translation, the date of a harvest
or whether the crop dominates the district.

Rate limits, timeouts, malformed replies and provider failures preserve
available model and map evidence. Search links can survive a failed review.
The interface exposes source disagreement so growers can inspect the inputs.

### Worked ranking example

[rankCrops](server/ranking.js) merges candidates by crop ID. Positions one
through five earn 5, 4, 3, 2 and 1 points. The model always uses those points.
Map points are multiplied by `min(1, share / 25)`, with share expressed in
percentage points. Tied map shares split the corresponding position points.

| Evidence | No field setting or no usable AI list | Field setting and usable AI list |
| --- | ---: | ---: |
| Neural model | ×1 | ×1 |
| Map after share adjustment | ×1.5 | ×1 |
| Groq when available | ×1 | ×1.5 |

Suppose rice ranks first in the model, second in Groq and third on the map
with a 12% share. Without field information it earns
`5 + 4 + 3 × (12 / 25) × 1.5 = 11.16`. With a field setting and the same
lists it earns `5 + 4 × 1.5 + 3 × (12 / 25) = 12.44`. The setting can also
change Groq's list. These illustrative points only order candidates.

Ties favor more sources, then alphabetical crop ID. Return five entries and
discard internal points. Only a model nominee carries its model score.
District hectares stay in a separate list. A first-place district crop can
therefore differ from the first recommendation without either display being
a transcription error.

### Interface and growing guides

[Browser code](server/public/app.js) accepts a Leaflet map click, marker drag,
coordinates, geolocation or the Chitwan example. A grower can specify lowland
or upland and irrigated or rainfed conditions. AbortController cancels stale
requests. A revision counter prevents late replies overwriting a newer site.
The browser allows 35 seconds for a request.

The results show conditions, warnings, source labels, comparison lists,
regional area and search links when available. Selecting a crop opens
[the guide panel](server/public/guide-panel.js) with a rainfall chart,
five practical steps, a field tip and any accepted site-specific advice.
[Built-in guides](server/public/crop-guides.js) cover 22 model crops and
14 additional crops, so instructions remain available when Groq fails.

The redesign uses a custom [valley illustration](server/public/valley.svg),
green palette, responsive panels and an illustrated seedling. CSS animates
the birds, seedling, pin and staggered results. Reduced-motion preferences
disable these effects. Narrow screens stack the form above results.

### Production checks

The [build](server/build.js) copies Leaflet into the static assets. Vercel
uses the `server` root and a 30-second prediction function. The Groq key is
a sensitive production variable. Keep local environment files out of Git.

The first December deployment served the page but returned 503 for Chitwan.
Logs showed that the function could not open `regions/nepal.json`. The
district loader selects files dynamically. Explicitly including `regions/**`
in [vercel.json](server/vercel.json) fixed the deployment. The second build
passed the live Chitwan comparison and opened “How to grow rice”. Ludhiana
returned HTTP 200 with wheat first and a local agricultural source.

All 32 Node tests passed. Chromium checks covered 320, 375, 810 and 1,360 px
widths and reduced motion. These checks supersede November's unresolved
public access check. They establish that the sampled workflows ran.

~~~sh
npm ci --prefix server
npm run build --prefix server
npm test --prefix server
ML_URL='' npm start --prefix server
~~~

Run the example request in another terminal. For broader checks, see the
[geographic run notes](reports/README.md) and [international check script](scripts/check_international.py).
Live runs consume provider quota and may differ as reports change. When
investigating a surprising result, record the coordinates, field setting,
soil fallback flag, wet quarter, independent lists and source dates together.
That record makes it possible to distinguish a data gap from a ranking change.
