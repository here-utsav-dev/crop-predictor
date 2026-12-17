// Run from the repository root with node docs/trace.mjs. No network or secrets.
import assert from 'node:assert/strict';
import { recommend } from '../server/recommend.js';
import model from '../server/model/model.js';
import { predictCrops } from '../server/inference.js';

delete process.env.GROQ_API_KEY;
// Annual-only example shared with server/inference.test.js
const climate = {
  header: { fill_value: -999 },
  properties: { parameter: {
    T2M: { ANN: 24.5 }, RH2M: { ANN: 56.17 }, PRECTOTCORR: { ANN: 3.65 },
  } },
  geometry: { coordinates: [84.35, 27.6, 357.81] },
};
const soil = {
  properties: { layers: [{ depths: [{ values: { mean: 60 } }], unit_measure: { d_factor: 10 } }] },
};
const result = await recommend(27.6, 84.35, async url => {
  const data = { 'power.larc.nasa.gov': climate, 'rest.isric.org': soil }[url.hostname];
  assert.ok(data, 'Unexpected provider');
  return { ok: true, json: async () => data };
});
const inputs = model.features.map((feature, i) => ({
  feature, value: result[feature],
  standardized: +((result[feature] - model.mean[i]) / model.scale[i]).toFixed(5),
}));
console.table(inputs);
console.table(predictCrops(result));
console.table(result.cropMap);
console.table(result.districtCrops.map(({ crop, hectares }) => ({ crop, hectares })));
console.table(result.crops.map(({ crop, sources, score }) => ({ crop, sources: sources.join(' + '), score })));
assert.equal(result.review.status, 'off');
assert.equal(result.season, undefined);
assert.equal(result.districtCrops[0].crop, 'rice');
assert.equal(result.review.original[0], 'pigeonpeas');
assert.deepEqual(result.crops.map(row => row.crop),
  ['rapeseed', 'rice', 'pigeonpeas', 'maize', 'kidneybeans']);
assert.equal(result.crops[0].score, null);
assert.equal(result.districtCrops[0].hectares, 29235);
assert.deepEqual(inputs.map(row => row.standardized), [-0.21843, -0.68449, -0.60509, 0.13657]);
