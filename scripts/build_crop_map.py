"""Build a compact regional reference from IFPRI MapSPAM. See server/regions/README.md."""
import gzip
import json
from pathlib import Path
import sys

import numpy as np
import rasterio

# Only map categories that identify a crop directly. In particular, small
# millet and temperate fruit are not aliases for finger millet or apple.
CROPS = dict(whea="wheat", rice="rice", maiz="maize", barl="barley",
             pmil="pearlmillet", sorg="sorghum", pota="potato", cass="cassava",
             chic="chickpea", pige="pigeonpeas", lent="lentil", soyb="soybean",
             grou="groundnut", cnut="coconut", sunf="sunflower", rape="rapeseed",
             sugc="sugarcane", cott="cotton", coff="coffee", rcof="coffee", bana="banana")
names = sorted(set(CROPS.values()))
shape = (720, 1440)
areas = np.zeros((len(names), *shape), dtype=np.float32)
total = np.zeros(shape, dtype=np.float32)
with rasterio.open(sys.argv[1]) as src:
    assert src.shape == (2160, 4320) and src.count == 46
    assert set(CROPS).issubset(src.descriptions)
    assert src.crs.to_epsg() == 4326 and np.allclose(src.bounds, [-180,-90,180,90])
    for index, code in enumerate(src.descriptions, 1):
        assert src.units[index-1] == "ha"
        band = src.read(index, masked=True).filled(0)
        band[np.isnan(band)] = 0  # Some bands also use NaN for missing pixels.
        assert np.isfinite(band).all() and band.min() >= 0
        hectares = band.reshape(720, 3, 1440, 3).sum(axis=(1, 3))
        total += hectares
        if code in CROPS:
            areas[names.index(CROPS[code])] += hectares

# Five (one-based crop ID, percent of all mapped area) pairs per quarter degree.
cells = np.zeros((*shape, 5, 2), dtype=np.uint8)
for slot in range(5):
    winner = areas.argmax(axis=0)
    ha = areas.max(axis=0)
    share = 100 * ha / np.maximum(total, 1)
    keep = (total >= 100) & (share >= 1)
    cells[:, :, slot, 0] = np.where(keep, winner + 1, 0)
    cells[:, :, slot, 1] = np.where(keep, np.rint(share), 0)
    np.put_along_axis(areas, winner[None], 0, axis=0)

path = Path(__file__).resolve().parents[1] / 'server/regions/crop-map.gz'
header = json.dumps(names).encode() + b'\n'
path.write_bytes(gzip.compress(header + cells.tobytes(), compresslevel=6, mtime=0))
print('Mapped cells', np.count_nonzero(cells[:,:,0,0]))
