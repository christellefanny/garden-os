import test from 'node:test';
import assert from 'node:assert/strict';
import {bedReplayAt,replaySuccession} from '../lib/bed-replay.ts';
import {blueprintRows,carryForward,coordinate,eligibleMemoryEntries,photoFingerprint} from '../lib/season-memory.ts';
const garlic={id:'gar',name:'Garlic',variety:'Music',category:'Vegetable',quantity:6,spacing:6,planted:'2026-10-17',seasonYear:2027,status:'Growing'};
test('explicit prior-fall garlic survives into spring without reusing stale annual dates',()=>{
 assert.equal(bedReplayAt(garlic,2027,4,'05-15').label,'Overwintered garlic');
 assert.equal(bedReplayAt(garlic,2027,7,'05-15').label,'First harvest expected');
 assert.notEqual(bedReplayAt({...garlic,status:'Finished'},2027,8,'05-15').label,'Open spot');
 assert.equal(bedReplayAt({...garlic,status:'Finished',cleared:'2027-07-18'},2027,8,'05-15').label,'Open spot');
 assert.equal(bedReplayAt({...garlic,seasonYear:undefined},2027,4).stage,'unknown');
 assert.equal(bedReplayAt({...garlic,name:'Tomato'},2027,4).stage,'unknown');
});
test('northern Illinois regional windows filter alongside actual gap and frost dates',()=>{
 const use=(month,finish,proposed)=>replaySuccession(2027,month,'2027-'+finish,'10-19','northern-il',proposed&&'2027-'+proposed);
 assert.equal(use(7,'07-18').from,'2027-07-19');
 assert.ok(use(7,'07-18').crops.some(c=>c.row.id==='broccoli'&&c.method==='Transplant'));
 assert.ok(use(7,'07-29').crops.some(c=>c.row.id==='broccoli'));
 assert.ok(!use(7,'07-30').crops.some(c=>c.row.id==='broccoli'));
 const august=use(8,'08-02','08-03');
 assert.deepEqual(august.crops.map(c=>c.row.id),['lettuce','bush-beans']);
 assert.deepEqual(use(8,'07-02').crops.map(c=>c.row.id),['radish','lettuce']);
 assert.equal(use(8,'08-18','08-12').from,'2027-08-19');
});
test('a photo key survives deletion of an earlier batch image and matches only this album scope',async()=>{
 const a=new Blob(['first']),b=new Blob(['second']);
 const key=await photoFingerprint('guest:test',b);
 assert.equal(key,await photoFingerprint('owner:test',[a,b].slice(1)[0]));
 assert.notEqual(key,await photoFingerprint('guest:test',a));
 assert.notEqual(key,await photoFingerprint('guest:other',b));
 assert.equal(eligibleMemoryEntries([{id:'guest:a',gardenId:'g',spaceId:'s'},{id:'x:b',gardenId:'g',spaceId:'s'},{id:'guest:b',gardenId:'g',spaceId:'other'},{id:'guest:c',gardenId:'g',collection:'inspiration'}],'guest','g','s').length,1);
 assert.equal(coordinate(-1),0);
 assert.equal(coordinate(2),1);
});
test('blueprint warns on conflicting outcomes and copies only selected plants with new identities',()=>{
 const tomato={...garlic,id:'tom',name:'Tomato',variety:'Amish Paste'};
 const before=JSON.stringify([garlic,tomato]);
 const result=blueprintRows([garlic,tomato],[{plantId:'gar',outcome:'Thrived'},{plantId:'gar',outcome:'Shaded out'},{plantId:'tom',outcome:'Thrived'}]);
 assert.equal(result[0].winner,false);assert.equal(result[0].caution,true);assert.equal(result[1].winner,true);
 const copy=carryForward([garlic,tomato],{tom:'move'},()=>'new');
 assert.deepEqual(copy.map(p=>[p.id,p.planted,p.status,p.placement]),[['new','','Planned','move']]);
 assert.equal(JSON.stringify([garlic,tomato]),before);
});
