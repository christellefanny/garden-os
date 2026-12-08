import test from 'node:test';
import assert from 'node:assert/strict';
import {differsFromGardenArtwork,initialLayout,nineBedLayout} from '../lib/garden-layout.ts';
test('uses the original artwork only while visible bed properties match it',()=>{
 assert.equal(differsFromGardenArtwork(nineBedLayout(null)),false);
 for(const [field,value] of [['name','Kitchen garlic'],['x',28],['y',22],['w',19],['h',28],['color','#a56d3a']]){
  assert.equal(differsFromGardenArtwork(nineBedLayout([{id:'garlic',[field]:value}])),true,field);
 }
 assert.equal(differsFromGardenArtwork(nineBedLayout([{id:'garlic',notes:'A new note',spaceId:'record'}])),false);
 assert.equal(differsFromGardenArtwork(initialLayout.slice(1)),true);
});
