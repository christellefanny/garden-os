import assert from 'node:assert/strict';
import test from 'node:test';
import {clearReplayPage,monthForGarden,readReplayPage} from '../lib/garden-replay.ts';

test('garden replay routes preserve a valid month and distinguish garden from bed',()=>{
 assert.deepEqual(readReplayPage(new URLSearchParams('view=my-gardens&garden=one&replay=1&month=8')),{bed:null,month:8});
 assert.deepEqual(readReplayPage(new URLSearchParams('view=my-gardens&garden=one&replay=1&bed=bed-id&month=12')),{bed:'bed-id',month:12});
 assert.deepEqual(readReplayPage(new URLSearchParams('view=my-gardens&garden=one&replay=1&month=13')),{bed:null,month:null});
 assert.equal(readReplayPage(new URLSearchParams('view=calendar&garden=one&replay=1&bed=bed-id')),null);
 assert.equal(readReplayPage(new URLSearchParams('view=my-gardens&replay=1&bed=bed-id')),null);
 const params = new URLSearchParams('view=my-gardens&garden=one&replay=1&bed=bed-id&month=8&foo=keep');
 clearReplayPage(params);
 assert.equal(params.toString(),'view=my-gardens&garden=one&foo=keep');
 assert.equal(monthForGarden(2026,new Date(2026,11,8)),12);
 assert.equal(monthForGarden(2027,new Date(2026,11,8)),6);
});
