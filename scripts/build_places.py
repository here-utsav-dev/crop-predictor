"""Pass a GeoNames cities15000.zip archive as the first argument."""
import json
import sys
import zipfile
from pathlib import Path

with zipfile.ZipFile(sys.argv[1]) as archive:
    places = []
    for line in archive.open('cities15000.txt'):
        row = line.decode('utf-8').split('\t')
        places.append([row[1], row[8], round(float(row[4]), 4), round(float(row[5]), 4)])
output = Path(__file__).resolve().parents[1] / 'server/regions/places.json'
output.write_text(json.dumps(places, ensure_ascii=False, separators=(',', ':')) + '\n')
