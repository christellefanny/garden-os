import test from 'node:test';
import assert from 'node:assert/strict';
import {clearGardenLayoutEntry,findSpaceOnLayout,readGardenLayoutEntry} from '../lib/garden-layout-bridge.ts';

const space=(id,garden_id,sourceLayoutId,archived=false)=>({id,garden_id,name:'Hot Peppers',notes:JSON.stringify({garden_os:1,notes:'',plants:[],entries:[],sourceLayoutId,archived})});
const beds=[space('upper','garden','upper-old'),space('lower','garden','lower-old'),space('stranger','other','neighbor'),space('retired','garden','past',true)];
const custom={id:'design',items:[{id:'bottom-shape',spaceId:'lower'},{id:'upper-shape',spaceId:'upper'}]};
const original={id:'original',items:[{id:'upper-old'},{id:'lower-old'},{id:'past'}]};
test('preferred layout wins and twin crop names never decide the selected shape',()=>{
 assert.deepEqual(findSpaceOnLayout('lower','garden',beds,[custom,original],'original'),{layout:'original',item:'lower-old'});
 assert.deepEqual(findSpaceOnLayout('upper','garden',beds,[custom,original],'design'),{layout:'design',item:'upper-shape'});
});
test('ignores duplicate connections, archived beds, and other gardens',()=>{
 const duplicates={id:'bad',items:[{id:'one',spaceId:'lower'},{id:'two',spaceId:'lower'}]};
 assert.equal(findSpaceOnLayout('lower','garden',beds,[duplicates]),undefined);
 assert.equal(findSpaceOnLayout('stranger','garden',beds,[{id:'other',items:[{id:'neighbor'}]}]),undefined);
 assert.equal(findSpaceOnLayout('retired','garden',beds,[original]),undefined);
});
test('saved layout URL is scoped and clears only its own keys',()=>{
 const p=new URLSearchParams('view=garden-layout&garden=kitchen&layoutEntry=saved&layoutTarget=test&layoutItem=pepper&keep=1');
 assert.deepEqual(readGardenLayoutEntry(p),{garden:'kitchen',layout:'test',item:'pepper'});
 clearGardenLayoutEntry(p);assert.equal(readGardenLayoutEntry(p),null);assert.equal(p.get('keep'),'1');
});
