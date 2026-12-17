import { readFileSync } from 'node:fs';

const places = JSON.parse(readFileSync(new URL('./regions/places.json', import.meta.url)));
const countries = new Intl.DisplayNames(['en'], { type: 'region' });

// Nearby populated places are landmarks. They do not establish municipal boundaries.
export function placeAt(lat, lon, district) {
  const code = district?.country === 'Nepal' ? 'NP' : district?.country === 'India' ? 'IN' : null;
  const scale = Math.cos(lat * Math.PI / 180);
  let closest = 15;
  let landmark;
  for (const [name, country, y, x] of places) {
    if (Math.abs(lat - y) > 0.14 || (code && code !== country)) continue;
    const dx = Math.abs(lon - x);
    const km = Math.hypot(lat - y, Math.min(dx, 360 - dx) * scale) * 111.2;
    if (km < closest) {
      closest = km;
      landmark = { nearbyCity: name, nearbyCountry: countries.of(country) };
    }
  }
  return { ...landmark, district: district?.name, country: district?.country };
}

export const fields = new Map([
  ['irrigated-lowland', 'Level lowland with irrigation'],
  ['rainfed-upland', 'Rainfed upland without irrigation'],
  ['irrigated-upland', 'Upland with irrigation'],
  ['rainfed-lowland', 'Rainfed lowland without irrigation'],
]);
