import assert from 'node:assert/strict';
import test from 'node:test';
import {readTimelineCalendarDraft,timelineCalendarHref} from '../lib/harvest-calendar-draft.ts';
const parse = str => readTimelineCalendarDraft(new URL(str,'http://local.test').searchParams);
test('timeline calendar starts with a validated milestone draft only',()=>{
  assert.deepEqual(parse(timelineCalendarHref('amish-paste','indoors','2027-03-23')),{
    title:'Start indoors: Amish Paste tomato',date:'2027-03-23',
    notes:'From the Harvest and Bloom Timeline. Adjust the date for your garden and growing conditions.',
  });
  assert.equal(parse(timelineCalendarHref('zinnias','outdoors','')).date,'');
  assert.equal(parse(timelineCalendarHref('bush-beans','indoors','2027-03-23')),undefined);
  assert.equal(parse(timelineCalendarHref('amish-paste','indoors','2027-02-30')),undefined);
  assert.equal(parse(timelineCalendarHref('fake','first','2027-03-23')),undefined);
  assert.equal(parse('/?view=settings&timelinePlant=amish-paste&timelineStage=first'),undefined);
});
