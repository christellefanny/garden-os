import {authenticated} from '@/lib/reminders-server';
import {draftKey,keepRows,type BedDraft,type DraftRecord} from '@/lib/bed-draft';
import {readDetails} from '@/lib/garden';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const keyId=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9-]{1,100}$/i.test(v);
async function handle(request:Request,save:boolean){
 const auth=await authenticated(request);
 if(!auth)return json({error:'Sign in to save your bed draft.'},401);
 try{
  const params=new URL(request.url).searchParams;
  const garden=params.get('garden'),space=params.get('space'),year=Number(params.get('year'));
  if(!keyId(garden)||!keyId(space)||!Number.isInteger(year)||year<1901||year>2201)return json({error:'Invalid bed draft.'},400);
  const owned=await auth.db.from('gardens').select('id,year').eq('id',garden).eq('user_id',auth.user.id).maybeSingle();
  if(owned.error)return json({error:'Could not read the garden.'},503);
  if(!owned.data||Number(owned.data.year)+1!==year)return json({error:'Source bed unavailable.'},404);
  const source=await auth.db.from('growing_spaces').select('name,notes,length_feet,width_feet,diameter_inches').eq('id',space).eq('garden_id',garden).maybeSingle();
  if(source.error)return json({error:'Could not read the source bed.'},503);
  if(!source.data)return json({error:'Source bed unavailable.'},404);
  const key=draftKey(auth.user.id,space,year);
  const current=await auth.db.from('garden_os_state').select('version,value').eq('user_id',auth.user.id).eq('key',key).maybeSingle();
  if(current.error)return json({error:'Could not read the signed-in draft.'},503);
  const record=(current.data??null) as DraftRecord|null;
  if(!save)return json({record});
  const raw=await request.text();
  if(raw.length>20000)return json({error:'Draft request too large.'},413);
  const {ids,version}=JSON.parse(raw);
  if(!Array.isArray(ids)||!ids.length||ids.length>100||!ids.every(keyId)||new Set(ids).size!==ids.length||!Number.isInteger(version)||version<0)
   return json({error:'Choose plants from this bed to keep.'},400);
  const row=source.data;
  const plants=keepRows(readDetails(row.notes).plants,ids);
  if(plants.length!==ids.length)return json({error:'The source bed changed. Refresh it and review your choices.'},409);
  const value:BedDraft={schema:1,year,bed:row.name,dimensions:{lengthFeet:row.length_feet,widthFeet:row.width_feet,diameterInches:row.diameter_inches},plants};
  // Same selections on a repeat save are a no-op; stale edits never overwrite a newer draft.
  const same=(old:BedDraft|undefined)=>old?.schema===1&&old.year===year&&old.bed===value.bed&&
   old.dimensions?.lengthFeet===value.dimensions.lengthFeet&&old.dimensions?.widthFeet===value.dimensions.widthFeet&&
   old.dimensions?.diameterInches===value.dimensions.diameterInches&&Array.isArray(old.plants)&&old.plants.length===plants.length&&
   old.plants.every((p,i)=>p.id===plants[i].id&&p.name===plants[i].name&&p.variety===plants[i].variety&&p.quantity===plants[i].quantity&&p.spacing===plants[i].spacing&&p.category===plants[i].category);
  if(same(record?.value))return json({record});
  if(version!==(record?.version??0))return json({error:'This draft changed on another device. Reopen the blueprint, then review and save again.'},409);
  const result=await auth.db.rpc('garden_os_save_state',{p_key:key,p_value:value,p_version:version});
  if(result.error){
   const conflict=['40001','23505'].includes(result.error.code);
   return json({error:conflict?'This draft changed on another device. Reopen the blueprint and try again.':'Could not save the bed draft.'},conflict?409:503);
  }
  return json({record:result.data?.[0] ? {version:result.data[0].version,value} : null});
 }catch{return json({error:'Could not read or save the bed draft.'},400);}
}
export function GET(request:Request){return handle(request,false);}
export function PUT(request:Request){return handle(request,true);}
