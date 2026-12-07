import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {draftKey,keepRows} from '../lib/bed-draft.ts';

test('bed draft storage uses real existing owner RLS and optimistic versioning',async()=>{
 const owner='a0a0a0a0-0000-4000-8000-000000000001',other='a0a0a0a0-0000-4000-8000-000000000002';
 const source={id:'source-plant',name:'Tomato',variety:'Roma',quantity:2,spacing:12,planted:'2027-05-22',status:'Growing',vaultPlantId:'private',cleared:'2027-09-20'};
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
    grant usage on schema public,auth to authenticated;grant execute on function auth.uid() to authenticated;
    insert into auth.users values('${owner}'),('${other}');`);
  await db.exec(await readFile(new URL('../supabase/garden-os-state.sql',import.meta.url),'utf8'));
  const key=draftKey(owner,'test-bed',2028);
  const value={schema:1,year:2028,bed:'Test bed',dimensions:{lengthFeet:8,widthFeet:4,diameterInches:null},plants:keepRows([source],['source-plant'])};
  assert.equal(value.plants[0].vaultPlantId,undefined);
  assert.equal(value.plants[0].cleared,undefined);
  assert.equal(value.plants[0].planted,'');
  await db.exec(`set role authenticated;set app.uid='${owner}';`);
  const saved=await db.query('select * from garden_os_save_state($1,$2,0)',[key,value]);
  assert.equal(saved.rows[0].version,1);
  await db.exec(`set app.uid='${other}';`);
  assert.deepEqual((await db.query('select * from garden_os_state where key=$1',[key])).rows,[]);
  await assert.rejects(db.query('select * from garden_os_save_state($1,$2,1)',[key,value]),{code:'22023'});
  await db.exec(`set app.uid='${owner}';`);
  const updated=await db.query('select * from garden_os_save_state($1,$2,1)',[key,{...value,bed:'Edited draft'}]);
  assert.equal(updated.rows[0].version,2);
  await assert.rejects(db.query('select * from garden_os_save_state($1,$2,1)',[key,value]),{code:'40001'});
 }finally{await db.close();}
});
