import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { readBetaJson, sameOrigin } from '../lib/beta-guards.ts';

test('beta endpoints allow only same-origin requests and validate JSON by actual UTF-8 byte length', async () => {
  const build=(body,origin='https://garden.example',type='application/json')=>new Request('https://garden.example/api/sage',{method:'POST',headers:{origin,'content-type':type},body});
  assert.equal(sameOrigin(build('{}')),true);
  assert.equal(sameOrigin(build('{}','https://other.example')),false);
  assert.equal(sameOrigin(new Request('https://garden.example/api/sage')),false);
  assert.deepEqual(await readBetaJson(build('{"text":"🌿"}'),32),{text:'🌿'});
  await assert.rejects(readBetaJson(build('{"text":"🌿"}'),13), RangeError);
  await assert.rejects(readBetaJson(build('{'),32), SyntaxError);
  await assert.rejects(readBetaJson(build('{}','https://garden.example','text/plain'),32), SyntaxError);
});

test('database reserves individual and total beta limits atomically and prevents direct account access',async()=>{
  const db=new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role;');
    const sql=await readFile(new URL('../supabase/garden-beta-quota.sql',import.meta.url),'utf-8');
    await db.exec(sql);
    await db.exec(sql); // Safe to apply more than once.
    const a='a'.repeat(64), b='b'.repeat(64), c='c'.repeat(64);
    const check=async (feature,who,limit,total)=>(await db.query('select public.garden_beta_reserve($1,$2,$3,$4) as allowed',[feature,who,limit,total])).rows[0].allowed;
    await db.exec('set role anon;');
    await assert.rejects(check('sage',a,2,3), /permission denied/);
    await db.exec('reset role; set role authenticated;');
    await assert.rejects(check('sage',a,2,3), /permission denied/);
    await assert.rejects(db.query('select * from public.garden_beta_daily_quota'), /permission denied/);
    await db.exec('reset role; set role service_role;');
    const reservations=await Promise.all([check('sage',a,2,3),check('sage',a,2,3),check('sage',a,2,3)]);
    assert.equal(reservations.filter(Boolean).length,2);
    assert.equal(await check('sage',b,2,3),true);
    assert.equal(await check('sage',c,2,3),false);
    assert.equal(await check('contact',a,1,2),true);
    assert.equal(await check('contact',a,1,2),false);
    assert.equal(await check('contact',b,3,41),false);
    assert.equal(await check('sage',a,11,100),false);
    assert.equal(await check('sage','*',2,3),false);
    assert.equal((await db.query('select pg_catalog.count(*)::integer as n from public.garden_beta_daily_quota')).rows[0].n, 5);
  } finally {await db.close()}
});
