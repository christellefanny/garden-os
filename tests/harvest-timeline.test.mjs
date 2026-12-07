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
test('zinnia indoor option never estimates outdoor blooms from indoor sowing, or from frost alone',()=>{
  const zinnia = row('zinnias');
  assert.equal(plantingTimeline(zinnia,'','04-27',now).dated,undefined);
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
  assert.equal(plantingTimeline(row('alaska-shasta-daisy'),'2027-05-29','04-27',now).dated,undefined);
});
