import {test} from 'node:test';
import assert from 'node:assert/strict';
import { gardenSpaceItems, stableLayoutSpaceDrafts } from '../lib/garden-space-layout.ts';

const space=(id,name,garden_id='yard',sourceLayoutId)=>({id,garden_id,name,type:'Raised Bed',length_feet:8,width_feet:4,notes:sourceLayoutId?JSON.stringify({sourceLayoutId}):null});
const bed=(id,name,spaceId='')=>({id,name,spaceId,spaceType:'Raised Bed',color:'#445522',emoji:'',x:2,y:4,w:15,h:17,notes:''});
test('new custom-layout linking includes peppers, uses only explicit IDs, and never merges same labels',()=>{
  const beds=[bed('pepper-a','Peppers'),bed('pepper-b','Peppers'),bed('existing','Tomatoes','existing-space')];
  const previous=[space('same-name','Peppers'),space('existing-space','Tomatoes'),space('elsewhere','Peppers','other','pepper-b')];
  const drafts=stableLayoutSpaceDrafts(beds,previous,'yard');
  assert.deepEqual(drafts.map(x=>[x.name,JSON.parse(x.notes).sourceLayoutId]),[['Peppers','pepper-a'],['Peppers','pepper-b']]);
  assert.deepEqual(stableLayoutSpaceDrafts([bed('pepper-a','Renamed bed'),...beds.slice(1)],[
    ...previous,space('created-a','Peppers','yard','pepper-a'),space('created-b','Peppers','yard','pepper-b')
  ],'yard'),[]);
  assert.deepEqual(stableLayoutSpaceDrafts(beds,previous,'planning'),[]);
});
test('real spaces remain distinct and stable through rename and reorder without writing or copying records',()=>{
  const spaces=[space('b','Peppers'),space('a','Peppers'),space('c','Other','other')];
  const first=gardenSpaceItems(spaces,'yard');
  assert.deepEqual(first.map(i=>[i.id,i.spaceId,i.name]),[['space:a','a','Peppers'],['space:b','b','Peppers']]);
  const second=gardenSpaceItems([{...spaces[1],name:'New name'},spaces[0]],'yard');
  assert.deepEqual(second.map(({name,...rest})=>rest),first.map(({name,...rest})=>rest));
  assert.equal(second[0].name,'New name');
  assert.deepEqual(gardenSpaceItems(spaces,'planning'),[]);
});
