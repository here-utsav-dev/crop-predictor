# International ranking checks · 12 December 2026

[Live results](international.csv) · [Earlier prompt](international-first-pass.csv)

## After adding the global crop map

[New live results](international-map.csv) use 36 crop guides, an independent
Groq shortlist, the neural model and an offline [IFPRI MapSPAM 2020 grid](../server/regions/README.md).
The earlier figures below describe the previous ranking system. The same
12 locations were checked again without specifying irrigation. Rajshahi was
retried after a rate limit. The updated run completed 11 AI reviews. Winnipeg
remained outside the temperature range, with crop area displayed separately.
Only Cần Thơ had a SoilGrids pH in this run.

| Location | Earlier first choice | Updated first choice |
|---|---|---|
| Ribeirao Preto | millet | sugarcane |
| Nakuru | barley | maize |
| Wagga Wagga | barley | wheat |
| Fresno | wheat | lentil |
| Can Tho | millet | rice |
| Mansoura | millet | wheat |
| Toulouse | barley | wheat |
| Niigata | millet | rice |
| Rosario | millet | soybean |
| Stellenbosch | barley | wheat |
| Rajshahi | maize | rice |
| Winnipeg | Outside range | Outside range |

The change lets the app recover crops that Groq omitted, such as rice in
Niigata. Fresno still ranks lentils first. The map has categories for
temperate fruit and other crops, but no individual grape or almond category.
Grapes appear third at Fresno and Stellenbosch. Map coverage, water access
and local farming practices limit these comparisons. Agreement with the map
cannot measure accuracy because the map is an input to the ranking.

## Findings from the earlier 28-crop version

The final run returned 11 reviewed rankings. Winnipeg's annual temperature
was below the reference range. Brazil initially returned HTTP 502 and
Australia hit the Groq timeout. The CSV includes successful retries of
those two requests. Only Cần Thơ returned a SoilGrids pH. Elsewhere the
network used its default and Groq received no pH.

Finger millet led five rankings and barley led four. In Niigata the network
ranked rice first, but the AI omitted it. Cần Thơ and Mansoura returned
the same five crops despite monthly rainfall estimates of 120.1 and 6.4 mm.
The app now flags recommendations with zero or one overlapping crop in the
two top-five lists. This is a disagreement flag, not a calibrated confidence score.

Both files use the worldwide catalog. The first pass still named millet and
pulses as examples. The final prompt removed those examples and the default
Groq model now uses a strict response schema. The repetition persisted.
Because multiple settings and upstream responses changed, this comparison
cannot isolate the influence of the prompt.

## What the checks establish

- Before the change, I sent one irrigated lowland climate profile to Groq
  four times, changing only its country label. Nepal, Brazil, Kenya and a
  repeat of Nepal all returned rice first. The repeated Nepal call changed
  the fourth and fifth choices. A single live difference cannot establish
  that a country label caused it.
- The code previously gave extra crop choices to some districts and used
  local area in ranking. At that stage all 28 guided crops became eligible worldwide in
  Groq. The neural network alone still covers 22. District figures are for
  comparison only. The original catalog omitted sugarcane, soybeans, potatoes and almonds. The current catalog includes the first three.
- The automated control uses the same measurements and field setting at
  the twelve points below, Pokhara and Nashik. The current test holds map evidence fixed for its ranking comparison. It intercepts requests before
  sending them and checks that all 14 Groq requests are byte-identical. With
  one fixed response, recommendations match at all 14 coordinates. This
  isolates the application's behavior from variation at the provider.
- The live requests use different climate records and no assumed irrigation.
  One coordinate per country cannot represent national agriculture. Each
  point is a location sample, without confirmed field boundaries or outcomes.
  District coverage, training data, crop coverage, missing soil measurements
  and generated advice remain potential sources of uneven performance.

## Regional references

These are examples of crops documented in broader growing areas. Sources
vary in date, scale and measurement. Use them to spot omissions, not to
calculate a yield or accuracy percentage.

| Sample | Agricultural context |
|---|---|
| Ribeirão Preto, Brazil | [Regional sugarcane production](https://www.dol.gov/sites/dolgov/files/ILAB/Brazil%20Sugarcane%20Report_508.pdf#page=30) |
| Nakuru, Kenya | [County agriculture division](https://www.nakuru.go.ke/ova_sev/division-of-agriculture/) lists maize, beans, Irish potatoes and wheat. |
| Wagga Wagga, Australia | [Riverina regional plan](https://www.lls.nsw.gov.au/__data/assets/pdf_file/0004/1457599/Riverina-NLP-Natural-Resource-Management-Plan-2022-2027.pdf#page=26) describes the wheat belt. |
| Fresno, USA | The [county’s 2024 report](https://www.fresnocountyca.gov/files/sharedassets/county/v/1/agricultural-commissioner/ag-crop-reports/ag-crop-and-livestock-report_2024.pdf#page=5) ranks almonds and grapes first and second by value. |
| Cần Thơ, Vietnam | [Municipal account of winter–spring rice](https://sokhcn.cantho.gov.vn/default.aspx?nid=31003&pid=57) |
| Mansoura, Egypt | [Governorate report](https://www.eeaa.gov.eg/Uploads/Reports/Files/2022112821552040.pdf#page=32) describes rice, cotton, wheat and maize. Irrigation is an important unknown here. |
| Toulouse, France | [Occitanie agricultural bulletin](https://draaf.occitanie.agriculture.gouv.fr/conjoncture-mensuelle-grandes-cultures-au-1er-septembre-2026-a10105.html) covers regional grain production. |
| Niigata, Japan | [Japan’s Ministry of Foreign Affairs](https://www.mofa.go.jp/policy/economy/summit/2008/venue/niigata_02.html) documents Koshihikari rice production. |
| Rosario, Argentina | [Rosario Board of Trade regional report](https://www.bcr.com.ar/es/mercados/gea/seguimiento-de-cultivos/resumen-del-informe-region-nucleo/resumen-del-informe-289) discusses maize and soybean planting. |
| Stellenbosch, South Africa | [Municipal material on the local wine-growing region](https://stellenbosch.gov.za/wp-content/uploads/library/2026/pdf24_merged-99.pdf#page=11) |
| Rajshahi, Bangladesh | [Bangladesh Sangbad Sangstha on local rice farming](https://www.bssnews.net/special-stories/384575) |
| Winnipeg, Canada | [Manitoba crop reports](https://www.gov.mb.ca/agriculture/crops/seasonal-reports/crop-report/) track seasonal field production. The app checks annual temperature before ranking, so cold winters can prevent a useful summer comparison. |

## Repeat

Run `npm test --prefix server` for the offline controls. With the app on
localhost port 3000, run `python scripts/check_international.py > /tmp/new-run.csv`.
The live check can use up to 12 Groq calls. Review status describes the AI
step. When it fails, the rank columns reflect the neural network alone.
