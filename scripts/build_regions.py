"""Build local lookup files. See server/regions/README.md for the source files."""
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

from shapely.geometry import shape, mapping

root = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'server/regions'
pages = (root / 'nepcrops.txt').read_text().split('\f')


def table(start, stop):
    records = {}
    for line in '\n'.join(pages[start-1:stop]).splitlines():
        match = re.match(r'^\s*(?:17 +)?([A-Z][A-Z ()/.-]+?) +([0-9-].*)', line)
        if match:
            name = match[1].replace('WAST', 'WEST').replace('RUKUMEAST', 'RUKUM EAST')
            records[name] = match[2].replace(',', '').split()
    return records


paddy, grains, minor = table(21, 23), table(24, 25), table(26, 28)
aliases = dict(Chitawan='Chitwan', Ilam='Illam', Kabhrepalanchok='Kavre',
               Makawanpur='Makwanpur', Sankhuwasabha='Sankhuwashava',
               Ramechhap='Ramechap', Nawalparasi4='Nawalparasi East',
               Nawalparasi5='Nawalparasi West', Rukum5='Rukum East', Rukum6='Rukum West')


def polygons(geom):
    g = shape(geom).simplify(.002, preserve_topology=True)
    parts = [g] if g.geom_type == 'Polygon' else g.geoms
    return [[[[round(x, 4), round(y, 4)] for x, y in ring]
             for ring in mapping(part)['coordinates']] for part in parts]


def save(country, districts):
    print(country, len(districts))
    with (output / (country + '.json')).open('w') as f:
        json.dump(districts, f, separators=(',', ':'))


def area(values):
    return 0 if values[0] == '-' else float(values[0])


nepal = []
for path in sorted((root / 'mapnp/package/highres-geojson').glob('*-District.geojson')):
    name = path.name.split('-')[0]
    key = aliases.get(name, name).upper()
    values = minor[key]
    # Blank production and yield cells can follow a missing area.
    fields = []
    for _ in range(3):
        if not values or values[0] == '-':
            fields.append(0)
            while values and values[0] == '-' and len(values) > 0:
                values = values[1:]
                if len(values) % 3 == 0:
                    break
        else:
            fields.append(area(values))
            values = values[3:]
    crops = dict(zip(['millet', 'buckwheat', 'barley'], fields))
    crops.update(rice=area(paddy[key][-3:]), maize=area(grains[key]), wheat=area(grains[key][3:]))
    features = json.loads(path.read_text())['features']
    nepal.append([aliases.get(name, name) if name[-1].isdigit() else name, crops,
                  [poly for feature in features for poly in polygons(feature['geometry'])]])
print({crop: sum(row[1][crop] for row in nepal) for crop in crops})
assert len(nepal) == 77
save('nepal', nepal)

# Include all years in the same district window. Avoid ambiguous district names.
names = {'Rice':'rice', 'Maize':'maize', 'Wheat':'wheat', 'Barley':'barley',
         'Ragi':'millet', 'Bajra':'pearlmillet', 'Guar Seed':'guar',
         'Gram':'chickpea', 'Arhar/Tur':'pigeonpeas', 'Masoor':'lentil',
         'Moth':'mothbeans', 'Moong(Green Gram)':'mungbean', 'Urad':'blackgram',
         'Banana':'banana', 'Coconut':'coconut', 'Cotton(Lint)':'cotton','Jute':'jute'}
areas = defaultdict(Counter)
states = defaultdict(set)
years = defaultdict(set)
with (root / 'ind.csv').open() as f:
    for row in csv.DictReader(f):
        if not 2020 <= int(row['Crop_Year']) <= 2022:
            continue
        key = row['District_Name'].lower().strip()
        states[key].add(row['State_Name'])
        years[key].add(row['Crop_Year'])
        if row['Crop'] in names:
            areas[key][names[row['Crop']]] += float(row['Area'] or 0)
features = json.loads((root / 'IND.json').read_text())['features']
counts = Counter(f['properties']['shapeName'].lower() for f in features)
india = []
for feature in features:
    name = feature['properties']['shapeName']
    key = name.lower()
    if counts[key] != 1 or len(states[key]) != 1 or len(years[key]) != 3:
        continue
    crops = {k: round(v/3, 1) for k,v in areas[key].items() if v >= 3}
    if crops:
        india.append([name, crops, polygons(feature['geometry'])])
save('india', india)
