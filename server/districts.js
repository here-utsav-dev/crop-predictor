import { readFileSync } from 'node:fs';

const databases = [
  ['Nepal', new URL('./regions/nepal.json', import.meta.url)],
  ['India', new URL('./regions/india.json', import.meta.url)],
];

function inside(ring, x, y) {
  let result = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) result = !result;
  }
  return result;
}

const bounds = new Map();
export function districtAt(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lon < 68 || lon > 98 || lat < 6 || lat > 38) return null;
  for (const [country, path] of databases) {
    if (!bounds.has(country)) {
      const rows = JSON.parse(readFileSync(path, 'utf8'));
      bounds.set(country, rows.flatMap(([name, areas, polygons]) => polygons.map(([ring, ...holes]) => {
        const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
        return { name, areas, ring, holes, west: Math.min(...xs), east: Math.max(...xs),
          south: Math.min(...ys), north: Math.max(...ys) };
      })));
    }
    for (const d of bounds.get(country)) {
      if (lon < d.west || lon > d.east || lat < d.south || lat > d.north) continue;
      if (inside(d.ring, lon, lat) && !d.holes.some(h => inside(h, lon, lat))) {
        return { name: d.name, country, crops: Object.entries(d.areas)
          .filter(([, hectares]) => hectares > 0)
          .sort((a,b) => b[1] - a[1]).slice(0, 5).map(([crop, hectares]) => ({ crop, hectares })) };
      }
    }
  }
  return null;
}

// Keep observed area and inferred scores in separate fields. A district may
// report crops outside the model's label set.
export function presentResults(prediction, district) {
  const warning = prediction.temperature < 8.825674745 || prediction.temperature > 43.67549305
    ? 'वार्षिक तापक्रम मोडेलको दायराभन्दा बाहिर छ। स्थानीय उचाइ र बाली मौसमको तापक्रम जाँच गर्नुहोस्।'
    : null;
  const climateCrops = warning ? [] : prediction.crops;
  if (!district) return warning ? { ...prediction, crops: [], warning } : prediction;
  const { crops, ...region } = district;
  return { ...prediction, region, warning, climateCrops, crops: climateCrops,
    districtCrops: crops.map(record => {
      const match = climateCrops.find(c => c.crop === record.crop);
      return { ...record, score: match?.score ?? null };
    }) };
}
