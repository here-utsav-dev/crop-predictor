# Wet-season predictions compared with crop records

12 December 2026 · [Full results and coordinates](season-comparison.csv)

The running app returned five choices for all 13 sites. Groq completed 10 reviews.
It changed five rankings but never changed the first crop. Dhangadhi, Jomsom and
Ludhiana used the seasonal model alone. Eight sites used default pH.

The comparison measures agreement with a selected regional crop. A city coordinate
can represent very different terrain from the cultivated area of its district.
Regional planting patterns reflect irrigation, crop prices and local practice.
They cannot establish suitability or yield on an individual field.

## Nepal

For each district, compare the largest planted area among paddy, maize, wheat,
millet, barley and buckwheat. The data cover all seasons. See Nepal's
[2024/25 agricultural statistics, tables 1.4–1.6](https://chitwan.ado.gov.np/sites/default/files/publication-file/URL%20Stat%20Book%20%202083%2003%2016%20_blzj7t6_0.pdf#page=21).
The app ranked rice first at all nine points. It matched six leading cereals.
The annual model matched two, Jumla and Kathmandu.

| Point | District | Largest cereal by area | Hectares | App rank |
|---|---|---|---:|---|
| Biratnagar | Morang | Rice | 87,139 | 1 |
| Janakpur | Dhanusha | Rice | 40,670 | 1 |
| Chitwan | Chitwan | Rice | 29,235 | 1 |
| Pokhara | Kaski | Rice | 16,590 | 1 |
| Butwal | Rupandehi | Rice | 60,576 | 1 |
| Dhangadhi | Kailali | Rice | 69,676 | 1 |
| Jumla | Jumla | Maize | 4,450 | 2 |
| Kathmandu | Kathmandu | Maize | 6,305 | Outside five |
| Jomsom | Mustang | Buckwheat | 356 | Unsupported |

Jumla and Kathmandu also report 2,930 and 4,924 hectares of paddy respectively.
Mustang reports no paddy area. The model has no buckwheat label. A check for
insufficient evidence before ranking would help avoid misleading results here.

## India

The sources use different measures, so the following checks are descriptive.

| Site | App first | Reference and result |
|---|---|---|
| Nashik | Rice | [Maharashtra 2025/26 estimates](https://krishi.maharashtra.gov.in/Site/Upload/GR/DISTRICTWISE%20APY-2025-26.pdf#page=1) show maize leads kharif cereals by area. Rice is grown, but maize was missing from the five. |
| Ludhiana | Pigeon pea | The [district agriculture office](https://ludhiana.nic.in/departments/state-govt/chief-agri/) documents paddy cultivation. Rice was missing from the five. |
| Jaisalmer | Moth bean | [Rajasthan's economic review, table 4.2](https://finance.rajasthan.gov.in/docs/budget/statebudget/2025-2026/EconomicReviewE.pdf#page=138) lists moth bean among the major kharif crops in zone I-C, alongside pearl millet and guar. |
| Thanjavur | Rice | [Tamil Nadu Agricultural University's district plan](https://agritech.tnau.ac.in/govt_schemes_services/pdf/NADP/20.%20Thanjavur%20DAP%20Final%20Report%202017-18.pdf#page=31) lists paddy among major crops. This is an older reference. |
