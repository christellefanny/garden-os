import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { plantTimingRows, timingSearch, timingForSavedPlant } from '../lib/harvest-bloom.ts';
import { flowerCornerProfiles } from '../lib/flower-corner-library.ts';
import { BEGINNER_PLANTS } from '../lib/beginner-plants.ts';
import { plantingCrops } from '../lib/planting-now.ts';

test('the public guide includes the entire public Flower Library and beginner crop list',()=>{
  const ids = new Set(plantTimingRows.map(p=>p.id));
  assert.equal(ids.size,plantTimingRows.length);
  for (const p of flowerCornerProfiles) assert.ok(ids.has(p.id),p.name);
  for (const p of [...plantingCrops,...BEGINNER_PLANTS]) assert.ok(timingSearch(p.name).length,p.name);
  for (const r of plantTimingRows) if(r.art?.src) assert.ok(existsSync(new URL('../public'+r.art.src,import.meta.url)),r.name);
});

test('approved examples keep their durations and their correct starting stage',()=>{
  const tomato=timingSearch('tomato Amish Paste')[0];
  assert.deepEqual([tomato.event,tomato.start,tomato.duration],['First harvest','From transplanting outdoors','80–85 days']);
  const zinnia=timingSearch(' zINNIA ')[0];
  assert.deepEqual([zinnia.event,zinnia.start,zinnia.duration],['First bloom','From sowing outdoors','8–12 weeks']);
  assert.equal(timingSearch('Shasta Alaska')[0].duration,'Summer');
  assert.deepEqual(timingSearch('not a known plant'),[]);
});

test('Vault estimates are exact only for known varieties; missing timing is not made up',()=>{
  const get=(name,variety,category)=>timingForSavedPlant({name,variety,category});
  assert.equal(get('Tomato','Amish Paste','Vegetable').duration,'80–85 days');
  assert.match(get('Tomato','Mystery cultivar','Vegetable').start,/typical for this plant type/);
  assert.equal(get('African Daisy','Cape Marigold','Flower').duration,'Best in mild weather');
  assert.equal(get('Uncatalogued','Unknown','Flower').duration,'No verified estimate');
  assert.equal(timingSearch('Japanese Painted Fern')[0].duration,'Does not flower');
});

test('mature illustrations use reviewed tiles, not generic foliage',()=>{
  for (const id of ['kilimanjaro','garden-party-blend','cape-marigold','watermelon','arugula','cabbage','basil','catalog-corn','day-neutral-strawberry']) {
    assert.ok(plantTimingRows.find(row=>row.id===id)?.art?.sprite, id);
  }
  assert.equal(plantTimingRows.find(row=>row.id==='german-chamomile').art,undefined);
});
