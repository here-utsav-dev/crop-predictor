import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { districtAt, presentResults } from './districts.js';
import { getCropGuide, fieldTips, plantingMethods } from './public/crop-guides.js';

test('district lookups use polygons and work away from the sampled city coordinates', () => {
  assert.equal(districtAt(28.25, 83.97).name, 'Kaski');
  assert.equal(districtAt(27.71, 85.32).crops[0].crop, 'maize');
  assert.equal(districtAt(20, 73.79).crops[0].crop, 'maize');
  assert.equal(districtAt(30.9, 75.85).crops[0].crop, 'rice');
  assert.equal(districtAt(12, 85), null);
  assert.equal(districtAt(-21, -48), null);
});

test('district records remain available beyond the climate training range', () => {
  const result = presentResults({temperature: -4.1, crops: [{crop:'rice',score:1}]}, districtAt(28.78, 83.73));
  assert.equal(result.region.name, 'Mustang');
  assert.equal(result.districtCrops[0].crop, 'buckwheat');
  assert.equal(result.districtCrops[0].hectares, 356);
  assert.equal(result.districtCrops[0].score, null);
  assert.deepEqual(result.climateCrops, []);
  assert.ok(result.warning);
});

test('all district crops have guides, methods and field checks', () => {
  for (const country of ['india','nepal']) {
    const rows = JSON.parse(readFileSync(new URL('./regions/' + country + '.json', import.meta.url)));
    assert.equal(rows.length, country === 'india' ? 582 : 77);
    for (const [,areas] of rows) {
      assert.ok(Object.values(areas).some(area => area > 0));
      for (const crop of Object.keys(areas)) {
        assert.ok(getCropGuide(crop)?.steps.length === 5 && plantingMethods[crop] && fieldTips[crop], crop);
      }
    }
  }
});
