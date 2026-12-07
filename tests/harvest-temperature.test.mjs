import assert from 'node:assert/strict';
import test from 'node:test';
import {plantingTemperatureNote} from '../lib/harvest-temperature.ts';
test('temperature notes distinguish plant-out night air from direct-sow soil and omit unknowns',()=>{
  assert.equal(plantingTemperatureNote('amish-paste').label,'Plant out: nights 45°F or warmer');
  assert.equal(plantingTemperatureNote('bell-pepper').label,'Plant out: nights above 55°F');
  assert.equal(plantingTemperatureNote('eggplant').label,'Plant out: nights above 50°F');
  assert.equal(plantingTemperatureNote('zinnias').label,'Direct sow: soil 70°F or warmer');
  assert.equal(plantingTemperatureNote('full-size-carrots'),undefined);
});
