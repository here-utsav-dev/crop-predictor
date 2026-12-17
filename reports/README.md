# Geographic check · 12 December 2026

[Latest district and climate comparison](district-comparison.csv) covers
13 locations. Groq completed nine reviews, three used the climate fallback,
and Jomsom was outside the training temperature range. The district lookup
uses the same Nepal records as the earlier comparison. This checks the lookup
and UI, not independent prediction accuracy. Jaisalmer's leading tracked crop
by average area is guar. The earlier report used moth bean as one of the
zone's major crops.

## Earlier batch before district lookup

The local Node app returned five distinct crops and twelve months of climate
data for each of 51 coordinates. These samples cover every Nepalese province,
Indian state and union territory, plus six other countries. They test the
service at selected points. No field observations or yield data were used.

- [Initial results](locations.csv) include the original and final top choice,
  the full ranking, the source of pH and the number of crops with both an AI
  method and a tip. SoilGrids supplied pH for 9 sites. The other 42 used 6.5.
- Groq retained 5 rankings and revised 1. The remaining 45 used the original
  ranking. A diagnostic request during the batch returned HTTP 429. The
  endpoint does not distinguish individual causes of review failure.
- [Slower follow-up requests](rechecks.csv) are separate from the initial run.

## Cases to verify locally

The reference CSV used by the model has a minimum temperature of 8.83 °C
and minimum rainfall of 20.21 mm. The app's annual mean temperature and
monthly rainfall estimate can differ from conditions in the growing season.
The following inputs fall below those dataset minima.

| Place | Input outside the dataset | First result |
| --- | --- | --- |
| Jomsom | −4.10 °C | Grapes |
| Gangtok | 7.45 °C | Grapes |
| Leh | −2.75 °C | Lentil |
| Paro | 6.12 °C | Grapes |
| Jaisalmer | 19.5 mm | Moth bean |

Groq retained grapes for Jomsom despite the temperature. Check the gridded
elevation and climate against field measurements before using these results.

## Repeat

With the app running on port 3000, run
`python scripts/check_locations.py > reports/new-run.csv` from the repository
root. The original batch used three concurrent workers. The script now runs
one site at a time with a 15-second pause to reduce throttling. Each site can
consume a Groq request when a key is configured.
