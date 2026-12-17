# District crop data

The app looks up polygons locally. District figures describe the area planted
across all seasons, among the crops covered by these files. They cannot establish
conditions at an individual field. Simplified boundaries can misclassify sites
close to an edge. When there is no match, the app uses climate estimates alone.

## Nepal

- [Ministry of Agriculture and Livestock Development, Statistical Information on Nepalese Agriculture 2024/25](https://chitwan.ado.gov.np/sites/default/files/publication-file/URL%20Stat%20Book%20%202083%2003%2016%20_blzj7t6_0.pdf#page=21),
  tables 1.4–1.6. The six columns are total paddy, maize, wheat, millet,
  buckwheat and barley. The last two follow the column headers, which differ
  from the order in the table title. Use district entries as published.
  Their sums differ slightly from the national totals. Blank cells contribute
  zero to the ranking and do not prove the crop is absent. Millet uses the
  finger millet guide as an example. Check the local species.
- [Aashish Manandhar, nepal-geojson 5.0.0-alpha](https://github.com/Acesmndr/nepal-geojson),
  MIT, see LICENSE-nepal.txt. The 77 geometries are simplified and rounded.

## India

- [India Data Portal, Area, Production and Yield](https://ckandev.indiadataportal.com/dataset/area-production-yield-apy/resource/f980409d-49a2-42ae-9eb0-182365005c04)
  via [Ankush Manhas's CSV conversion](https://github.com/Ankush-Manhas840/crop-yield-prediction/blob/master/data/crop_production.csv),
  [ODC Attribution](https://opendatacommons.org/licenses/by/1-0/).
  Sum seasonal areas by crop and divide by three for 2020–21 to 2022–23.
  Use only unique district names with records in all three years and matching
  boundaries. A missing crop-year contributes zero. Coverage is 582 districts
  and 17 tracked crops. Other crops can occupy more land.
- [geoBoundaries IND ADM2](https://www.geoboundaries.org/api/current/gbOpen/IND/ADM2/),
  IND-ADM2-76128533, 2021 boundaries from Pathways Data Pvt. Ltd. and
  lgdirectory.gov.in. The adapted India database is made available under
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  District shapes were simplified and joined to crop areas. See india.json.

## Rebuild

In a scratch directory, save the Nepal report as nepcrops.pdf and run
`pdftotext -layout nepcrops.pdf nepcrops.txt`. Extract the
`npm pack nepal-geojson@5.0.0-alpha` tarball under mapnp/ keeping package/.
Save the Indian crop CSV as ind.csv and the geoBoundaries
simplifiedGeometryGeoJSON as IND.json. With Shapely installed, run
`python scripts/build_regions.py /path/to/scratch` from the project root.

## Nearby place names

[GeoNames cities15000](https://download.geonames.org/export/dump/cities15000.zip),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reduced to place name,
country code and rounded coordinates. Rebuild with
`python scripts/build_places.py /path/to/cities15000.zip`. The closest listed
place within 15 km provides context only. Country is constrained by district
where a district match exists. No external geocoding request is made.

## Worldwide physical crop area

`crop-map.gz` is a derivative of International Food Policy Research Institute
(IFPRI), 2026, [Global Spatially-Disaggregated Crop Production Statistics
Data for 2020 Version 2.0 Release 2](https://doi.org/10.7910/DVN/SWPENT),
Harvard Dataverse. Accessed via the [CGIAR Climate Action Data Hub](https://cgiar-climate-data-hub.github.io/catalog/spam2020/).
The source and adapted grid are licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Rebuild with NumPy and Rasterio installed:

```sh
curl -fL https://digital-atlas.s3.amazonaws.com/cdh/data/mapspam2020-v2r2/cog/spam2020-physical_area-all.tif -o /tmp/physical-area.tif
python scripts/build_crop_map.py /tmp/physical-area.tif
```

Input SHA-256: `223237249ebe9aad767b518bee985931eb5f83dde1b53a0f5cfc539708205b8b`.

The builder sums 3 × 3 native cells into quarter-degree cells. It uses
all production systems and all 46 physical-area bands for the denominator,
treating missing pixels as zero. Twenty guide crops can be matched directly,
including coffee by summing its two bands. Grouped fruit and small millet
are excluded from the numerator to avoid claiming species-level evidence.
At least 100 mapped hectares are required per cell. Keep the five largest
matched crops with at least 1% share and round percentages to whole numbers.
Listed percentages therefore need not sum to 100. The file contains a
newline-terminated JSON crop index and ten bytes per cell, five pairs of
one-based crop ID and percent, with zero padding, ordered north to south
and west to east. A cell describes modeled regional agriculture in 2020.
Resolution, field boundaries, season and changes since then limit its use.
