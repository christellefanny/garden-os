import assert from 'node:assert/strict';
import test from 'node:test';
import {plantTimingRows} from '../lib/harvest-bloom.ts';
import {plantingTimeline, dateKey, timelineFrost} from '../lib/harvest-timeline.ts';
const row = id => plantTimingRows.find(p => p.id === id);
const now = new Date('2026-12-07T00:00:00Z');
test('named tomato spring plan combines the packet windows without implying a chosen date',()=>{
  const {dated} = plantingTimeline(row('amish-paste'),'','04-27',now);
  assert.equal(dated.suggested,true);
  assert.deepEqual([dated.indoors.from,dated.indoors.to,dated.plantFrom,dated.plantTo,dated.first,dated.last].map(dateKey),
    ['2027-03-23','2027-04-13','2027-05-04','2027-05-11','2027-07-23','2027-08-04']);
});
test('an actual date replaces the suggested range without changing the count-from event',()=>{
  const {dated} = plantingTimeline(row('amish-paste'),'2027-05-29','04-27',now);
  assert.equal(dated.suggested,false);
  assert.equal(dateKey(dated.first),'2027-08-17');
  assert.equal(dateKey(dated.last),'2027-08-22');
});
test('zinnia uses a sourced direct-sow window, not its optional indoor start',()=>{
  const zinnia = row('zinnias');
  const suggested=plantingTimeline(zinnia,'','04-27',now).dated;
  assert.deepEqual([suggested.plantFrom,suggested.plantTo,suggested.first,suggested.last].map(dateKey),['2027-05-04','2027-05-11','2027-06-29','2027-08-03']);
  assert.equal(suggested.indoors,undefined);
  const {dated,start}=plantingTimeline(zinnia,'2027-05-11','04-27',now);
  assert.equal(start.indoor,true);
  assert.equal(start.label,'Direct sow outdoors');
  assert.equal(dated.indoors,undefined);
  assert.equal(dateKey(dated.first),'2027-07-06');
  assert.equal(dateKey(dated.last),'2027-08-03');
});
test('no fake cold-weather validation or calendar dates for no-frost and seasonal rows',()=>{
  assert.equal(timelineFrost(2027,'02-29'),undefined);
  assert.equal(plantingTimeline(row('amish-paste'),'',null,now).dated,undefined);
  const daisy=plantingTimeline(row('alaska-shasta-daisy'),'2027-05-29','04-27',now);
  assert.equal(daisy.dated,undefined);
  assert.equal(dateKey(daisy.seedWindows.indoors.from),'2027-03-02');
  assert.equal(dateKey(daisy.seedWindows.outdoors.to),'2027-04-13');
});

test('every plant has a qualitative path if dated timing is not available', async () => {
  const {timelineStages}=await import('../lib/harvest-timeline.ts');
  for(const p of plantTimingRows) {
    assert.ok(timelineStages(p).startLabel, p.name);
    assert.ok(timelineStages(p).finishLabel, p.name);
  }
  assert.deepEqual(timelineStages(row('alaska-shasta-daisy')),{startLabel:'Establish',finishLabel:'Bloom',kind:'bloom',hasSeason:true});
  assert.deepEqual(timelineStages(row('autumn-fern')),{startLabel:'Plant',finishLabel:'Foliage',kind:'foliage',hasSeason:false});
  assert.equal(timelineStages(row('garlic')).startLabel,'Plant cloves');
  assert.equal(timelineStages(row('catalog-beans')).hasSeason,false);
});

test('cool-season carrot estimate uses a pre-frost sowing window without the frost-risk warning',()=>{
  const {dated}=plantingTimeline(row('full-size-carrots'),'','04-27',now);
  assert.deepEqual([dated.plantFrom,dated.plantTo,dated.first,dated.last].map(dateKey),['2027-03-30','2027-04-13','2027-05-24','2027-06-27']);
  assert.equal(dated.frostRisk,false);
  assert.equal(dateKey(dated.frost),'2027-04-27');
});
