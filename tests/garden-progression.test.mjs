import test from 'node:test';
import assert from 'node:assert/strict';
import {gardenMonths,explicitSpace,mapCue,monthLabel,replaySeason} from '../lib/garden-progression.ts';
import {readReplayPage} from '../lib/garden-replay.ts';
import {rotationSuggestion,readRotation,rotationLabels,rotationRows} from '../lib/garden-rotation.ts';
const plant=(name,id,extra={})=>({name,id,quantity:2,spacing:12,variety:'',status:'Planned',planted:'',...extra});
function space(id,name,plants,details={},sun='Full sun'){
 return {id,name,type:'Raised Bed',sun_exposure:sun,notes:JSON.stringify({garden_os:1,notes:'',plants,entries:[],...details})};
}
test('cross-year map derives both winters and summer harvest from one bed record',()=>{
 const g=space('g','Garlic',[plant('Garlic','g',{status:'Growing',planted:'2026-11-07',seasonYear:2027})]);
 const months=gardenMonths(2027);
 assert.equal(months.length,15);
 assert.equal(monthLabel(months[2]),'December 2026');
 assert.equal(monthLabel(months[3]),'January 2027');
 assert.equal(mapCue(g,2027,months[2]).label,'Overwintering');
 assert.equal(mapCue(g,2027,months[3]).label,'Overwintered garlic');
 assert.equal(mapCue(g,2027,months[8]).label,'Harvest time is soon');
 assert.equal(mapCue(g,2027,months[9]).label,'First harvest expected');
 assert.equal(replaySeason(months[2].month),'winter');
 assert.equal(replaySeason(months[9].month),'summer');
 assert.deepEqual(readReplayPage(new URLSearchParams('view=garden-layout&replay=1&garden=x&bed=g&month=12&replayYear=2026&layoutFrom=original')),{bed:'g',month:12,year:2026,map:true,layout:'original'});
});
test('explicit identity does not guess names or resolve ambiguous imports',()=>{
 const one=space('one','Tomatoes',[plant('Tomato','t')],{sourceLayoutId:'left'});
 const two=space('two','Tomatoes',[plant('Tomato','t2')],{sourceLayoutId:'right'});
 const archived=space('old','Tomatoes',[],{archived:true});
 assert.equal(explicitSpace({id:'left'},[two,one])?.id,'one');
 assert.equal(explicitSpace({id:'right',spaceId:'one'},[two,one])?.id,'one');
 assert.equal(explicitSpace({id:'left',spaceId:'missing'},[one]),undefined);
 assert.equal(explicitSpace({id:'missing',spaceId:'old'},[archived]),undefined);
 assert.equal(explicitSpace({id:'missing',name:'Tomatoes'},[one,two]),undefined);
 assert.equal(explicitSpace({id:'left'},[one,{...one,id:'other'}]),undefined);
});
test('warmth for warm-season beds and logged versus estimated harvest stay distinct',()=>{
 const may={year:2027,month:5},aug={year:2027,month:8};
 for(const name of ['Bell Pepper','Hot Pepper','Okra']){
  assert.equal(mapCue(space('bed','Test',[plant(name,'p',{planted:'2027-06-05'})]),2027,may).label,'Waiting for warm soil');
 }
 const varieties=[['Hot Pepper','Habanero'],['Hot Pepper','Serrano'],['Okra','Clemson Spineless']];
 for(const [name,variety] of varieties){
  assert.equal(mapCue(space('bed','Test',[plant(name,'p',{variety,planted:'2027-06-10'})]),2027,aug).label,'First harvest expected');
 }
 const growing=plant('Tomato','tomato',{status:'Growing',planted:'2027-06-03'}),log={id:'h',date:'2027-08-01',text:'Picked',kind:'Harvest',plantId:'tomato'};
 assert.equal(mapCue(space('bed','Test',[growing],{entries:[log]}),2027,aug).label,'Harvest logged');
 assert.notEqual(mapCue(space('bed','Test',[growing]),2027,aug).label,'Harvest logged');
 assert.equal(mapCue(space('bed','Test',[growing,plant('Okra','o')]),2027,aug).label,'Mixed planting');
});
test('rotation retains manual choices, fills safe slots and saves choices without rewriting beds',()=>{
 const records=[space('t','Tomato Bed',[plant('Tomato','t')]),space('p','Pepper Bed',[plant('Hot Pepper','p')]),space('g','Garlic Bed',[plant('Garlic','g')]),space('o','Okra Bed',[plant('Okra','o')]),space('s','Shady bed',[],{},'Shade')];
 const before=JSON.stringify(records),rows=rotationRows(records,2027);
 const fixed={g:{action:'keep'}};
 const choices=rotationSuggestion(rows,fixed);
 assert.deepEqual(choices.g,fixed.g);
 const moves=[choices.p.target,choices.t.target];
 assert.equal(moves.filter(t=>t==='o').length,1);
 assert.equal(moves.includes('s'),false);
 assert.equal(moves.includes('g'),false);
 const freed={...choices};delete freed.g;
 const suggestedAgain=rotationSuggestion(rows,freed);
 assert.equal([suggestedAgain.p.target,suggestedAgain.t.target].filter(t=>t==='g').length,1);
 assert.deepEqual(readRotation(JSON.stringify({schema:1,choices}),rows),choices);
 assert.equal(JSON.stringify(records),before);
 assert.equal(rotationLabels(rows,{p:{action:'move',target:'o'},t:{action:'move',target:'o'}}).o,'Destination conflict');
});

test('warmth cues label confirmed or catalog-based target methods without guessing from the crop',()=>{
 const date={year:2027,month:4},frost='05-15';
 const cue=(name,extra={})=>mapCue(space('bed','Test',[plant(name,'p',extra)]),2027,date,frost).detail;
 assert.match(cue('Tomato',{planted:'2027-06-05',plantingMethod:'transplant'}),/^Transplanting target /);
 assert.match(cue('Okra',{planted:'2027-06-05',plantingMethod:'direct-sow'}),/^Sow target /);
 assert.match(cue('Tomato',{planted:'2027-06-05'}),/^Planting target /);
 assert.match(cue('Tomato',{variety:'Amish Paste'}),/^Transplanting target /);
});
