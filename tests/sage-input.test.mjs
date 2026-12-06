import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sageInput } from '../lib/sage-input.ts';
const user = content => ({role:'user',content});
test('Ask Sage accepts a bounded conversation and the manually chosen optional zone', () => {
  const messages = [user(' Beans? '),{role:'assistant',content:'Which type?'},user('Bush beans')];
  assert.deepEqual(sageInput({zone:' 5B ',messages}),{zone:'5b',messages:[user('Beans?'),...messages.slice(1)]});
  assert.deepEqual(sageInput({messages:[user('Beans?')]}),{messages:[user('Beans?')]});
});
test('Ask Sage rejects oversized, malformed, or impossible zone and role input', () => {
  for (const body of [null, [], {}, {messages:[]}, {messages:[user('')]}, {messages:[user('x'.repeat(601))]}, {messages:[user('a'),user('b')]}, {zone:'Plainfield',messages:[user('a')]}, {zone:'0b',messages:[user('a')]}, {zone:5,messages:[user('a')]}, {messages:[{role:'system',content:'a'}]}, {messages:Array(9).fill(user('too long'))}]) assert.equal(sageInput(body),null);
});
