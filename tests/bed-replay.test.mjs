import test from 'node:test';
import assert from 'node:assert/strict';
import {bedReplayAt,plantHasReplayYear,replayMonths,replaySuccession,sampleReplayPlants} from '../lib/bed-replay.ts';
const get=(id)=>sampleReplayPlants.find(p=>p.id===id);
test('the sample moves from waiting to first bloom/harvest and shows a dated gap',()=>{
 assert.equal(bedReplayAt(get('tomato'),2027,4).stage,'waiting');
 assert.equal(bedReplayAt(get('zinnia'),2027,6).stage,'growing');
 assert.equal(bedReplayAt(get('zinnia'),2027,7).stage,'flower');
 assert.equal(bedReplayAt(get('tomato'),2027,8).stage,'harvest');
 assert.equal(bedReplayAt(get('peas'),2027,7).label,'Finishing this month');
 assert.equal(bedReplayAt(get('peas'),2027,8).label,'Open spot');
});
test('frost suggestions apply to eligible plans only; older planting dates are not replayed in a new year',()=>{
 const plan={...get('tomato'),planted:''};
 assert.equal(bedReplayAt(plan,2027,6,'04-21').window.basis,'Estimated from spring frost');
 assert.equal(bedReplayAt(plan,2027,6).stage,'unknown');
 assert.equal(bedReplayAt({...plan,status:'Growing'},2027,6,'04-21').stage,'unknown');
 assert.equal(bedReplayAt(get('tomato'),2028,8,'04-21').stage,'unknown');
});
test('a dated log is distinct from a prediction, and an undated finish does not fabricate an opening',()=>{
 const plant=get('tomato');
 const log=[{kind:'Harvest',plantId:plant.id,date:'2027-08-17'}];
 assert.equal(bedReplayAt(plant,2027,8,null,log).stage,'recorded');
 assert.equal(bedReplayAt({ ...plant,status:'Finished' },2027,8).stage,'unknown');
 assert.equal(bedReplayAt(plant,2027,5,null,[],{end:'2027-05-01'}).stage,'young');
});
test('warm spring planning is conditional and early plants have their own art stage',()=>{
 for(const id of ['tomato','basil']) {
  const plant=get(id);
  assert.equal(bedReplayAt(plant,2027,5,'05-15').stage,'cool');
  assert.notEqual(bedReplayAt({...plant,status:'Growing'},2027,5,'05-15').stage,'cool');
 }
 assert.equal(bedReplayAt(get('peas'),2027,5,'05-15').stage,'growing');
 assert.equal(bedReplayAt(get('tomato'),2027,6,'05-15').art,'seedling');
 assert.equal(bedReplayAt(get('tomato'),2027,8,'05-15').art,'mature');
 assert.equal(bedReplayAt(get('peas'),2027,8,'05-15').art,'hidden');
});
test('succession screens outdoor starts by the full maturity range and keeps pansies separate',()=>{
 const options=replaySuccession(2027,8,'2027-07-02','10-19');
 assert.equal(options.days,65);
 assert.deepEqual(options.crops.map(c=>c.row.id),['radish','lettuce','bush-beans']);
 assert.equal(options.pansy.id,'pansies');
 const late=replaySuccession(2027,9,'2027-09-20','10-19');
 assert.equal(late.days,28);
 assert.equal(late.crops.length,0);
 assert.equal(replaySuccession(2027,8,'2027-07-02'),undefined);
});

test('December and the following spring use the same saved fall garlic date',()=>{
 const garlic={id:'garlic',name:'Garlic',variety:'',quantity:18,status:'Growing',planted:'2026-11-07'};
 assert.equal(replayMonths.length,12);
 assert.equal(replayMonths[11],'December');
 const june=bedReplayAt(garlic,2026,6);
 assert.equal(june.label,'Not planted yet');
 assert.match(june.caption,/Nov 7/);
 assert.equal(bedReplayAt(garlic,2026,12).label,'Overwintering');
 assert.equal(bedReplayAt(garlic,2027,1).label,'Overwintered garlic');
 assert.equal(bedReplayAt(garlic,2027,4).window.from,'2026-11-07');
 assert.equal(bedReplayAt(garlic,2027,7).label,'First harvest expected');
 assert.equal(plantHasReplayYear(garlic,2028),false);
 assert.equal(plantHasReplayYear({...garlic,cleared:'2026-12-15'},2027),false);
 assert.equal(plantHasReplayYear({...garlic,status:'Planned'},2027),false);
 assert.equal(plantHasReplayYear({...garlic,status:'Finished'},2027),false);
 assert.equal(plantHasReplayYear({...get('tomato'),planted:'2026-11-07',status:'Growing'},2027),false);
});
