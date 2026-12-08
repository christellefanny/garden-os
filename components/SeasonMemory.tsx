'use client';

import Link from "next/link";
import {useEffect,useId,useRef,useState,type FormEvent,type ReactNode} from 'react';
import type {Plant,Space} from '@/lib/garden';
import {transact} from '@/lib/photo-local';
import {photoRequest,type PhotoEntry} from '@/lib/photo-cloud';
import {supabase} from '@/lib/supabase';
import {cropFamily} from "@/lib/garden-rotation";
import type {BedDraft,DraftRecord} from '@/lib/bed-draft';
import {blueprintRows,carryForward,coordinate,eligibleMemoryEntries,outcomes,photoFingerprint,type MemoryPhoto,type Outcome,type SeasonPin} from '@/lib/season-memory';
import {replayMonths} from '@/lib/bed-replay';
import styles from './SeasonMemory.module.css';

type Context={owner:string;garden:string;space:string};
type Props={bed:string;year:number;plants:readonly Plant[];pins:readonly SeasonPin[];
 onPins:(pins:SeasonPin[])=>Promise<boolean>;context?:Context;example?:readonly MemoryPhoto[];
 onRotationPlan?:()=>void;
 draftGardens?:{id:string;name:string}[];onCreateDraftBed?:(draft:BedDraft,id:string,name:string)=>Promise<boolean>;
 month?:number;canvas?:ReactNode;dimensions?:Pick<Space,'length_feet'|'width_feet'|'diameter_inches'>;busy?:boolean};
type DraftPlants=ReturnType<typeof carryForward>;
const sampleKey=(year:number)=>`garden-atelier-season-memory-sample-${year}-v1`;
const label=(p:Pick<Plant,"name"|"variety">)=>[p.name,p.variety].filter(Boolean).join(' · ');

function useMemoryJournal(context:Context|undefined,year:number,example:readonly MemoryPhoto[]|undefined) {
 const [local,setLocal]=useState<MemoryPhoto[]>([]);
 const [status,setStatus]=useState('');
 const [refresh,reload]=useState(0);
 const owner=context?.owner,garden=context?.garden,space=context?.space;
 useEffect(()=>{
  if(!owner||!garden||!space)return;
  let alive=true;
  const urls:string[]=[];
  void (async()=>{
   try{
    let entries=eligibleMemoryEntries(await transact<PhotoEntry[]>('entries','readonly',s=>s.getAll()),owner,garden,space);
    let cloudNotice='';
    if(owner!=='guest'){
     try{
      const {records=[]}=await photoRequest(supabase,'GET',undefined,{garden,space});
      const remote=records.flatMap(({value,version,urls})=>value.kind==='entry'&&!value.deleted?[{value,version,urls}]:[]);
      const listed=new Map(entries.map(e=>[e.id,e]));
      const pending=entries.filter(e=>!e.cloudVersion);
      const synced:PhotoEntry[]=[];
      for(const rr of remote){
       if(!alive)return;
       const r=rr.value,cached=listed.get(r.id);
       const imageDetails:PhotoEntry['photoDetails']={};
       const blobs:Blob[]=[];
       for(let i=0;i<(r.cloudPaths?.length??0);i++){
        const info=r.photoDetails?.[String(i)];
        if(!(info?.date||r.date).startsWith(year+'-'))continue;
        const idx=cached?.cloudPaths?.indexOf(r.cloudPaths![i])??-1;
        let blob=idx>=0?cached?.photos[idx]:undefined;
        if(!blob&&rr.urls?.[i])try{
         const response=await fetch(rr.urls[i],{signal:AbortSignal.timeout(15000)});
         if(response.ok)blob=await response.blob();
        }catch{}
        if(!blob){cloudNotice='Some private photos are unavailable right now.';continue;}
        if(info)imageDetails[String(blobs.length)]=info;
        blobs.push(blob);
       }
       if(blobs.length)synced.push({...r,photoDetails:imageDetails,photos:blobs,cloudVersion:rr.version});
      }
      entries=[...pending.filter(e=>!records.some(r=>r.value.id===e.id)),...synced];
     }catch{cloudNotice='Cloud photos are unavailable. Showing originals on this device.';}
    }
    const matches=new Map<string,MemoryPhoto>();
    for(const entry of entries) for(const [idx,blob] of entry.photos.entries()){
     const info=entry.photoDetails?.[String(idx)];
     const date=info?.date||entry.date;
     if(!date.startsWith(year+'-') || !alive)continue;
     const id=await photoFingerprint(entry.id,blob);
     if(!alive || matches.has(id))continue;
     const src=URL.createObjectURL(blob);
     urls.push(src);matches.set(id,{id,src,date,name:info?.name || entry.caption || 'Garden photo'});
    }
    if(alive){setLocal([...matches.values()].sort((a,b)=>b.date.localeCompare(a.date)));setStatus(cloudNotice);}
   }catch{ if(alive){setLocal([]);setStatus('Photos are unavailable in this browser. Open Photo Journal to sync your garden photos, then refresh here.');} }
  })();
  return ()=>{alive=false;urls.forEach(URL.revokeObjectURL);};
 },[owner,garden,space,year,refresh]);
 return {photos:example ?? local,status,refresh:()=>reload(v=>v+1)};
}

export default function SeasonMemory({bed,year,plants,pins,onPins,month,canvas,context,example,dimensions,busy=false,onRotationPlan,draftGardens=[],onCreateDraftBed}:Props){
 const panelId=useId();
 const photoSelect=useRef<HTMLSelectElement>(null);
 const pinPreview=useRef<HTMLElement>(null);
 const [view,setView]=useState<'pins'|'blueprint'>('pins');
 const [photoId,setPhotoId]=useState('');
 const [plantId,setPlantId]=useState('');
 const [outcome,setOutcome]=useState<Outcome>('Thrived');
 const [position,setPosition]=useState({x:.5,y:.5});
 const [selected,setSelected]=useState<string>();
 const [galleryPhoto,setGalleryPhoto]=useState<string>();
 const [pinEdit,setPinEdit]=useState<Pick<SeasonPin,'id'|'outcome'|'x'|'y'>>();
 const [all,setAll]=useState(false);
 const [saving,setSaving]=useState(false);
 const [message,setMessage]=useState('');
 const [choices,setChoices]=useState<Record<string,'keep'|'move'|''>>({});
 const [draft,setDraft]=useState<DraftPlants>([]);
 const [accountDraft,setAccountDraft]=useState<DraftRecord|null>(null);
 const [draftLoading,setDraftLoading]=useState(false);
 const [draftReady,setDraftReady]=useState(false);
 const [createReview,setCreateReview]=useState(false);
 const [destination,setDestination]=useState('');
 const [bedName,setBedName]=useState('');
 const [created,setCreated]=useState(false);
 const [creating,setCreating]=useState(false);
 const canSaveAccount=!!context&&context.owner!=='guest';
 const [savedDraft,setSavedDraft]=useState<Omit<DraftPlants[number],"vaultPlantId"|"sourceId">[]>([]);
 const {photos,status,refresh}=useMemoryJournal(context,year,example);
 const picked=photos.find(p=>p.id===photoId);
 const observed=pins.find(p=>p.id===selected&&(all||!month||Number(p.date.slice(5,7))===month));
 const observedPhoto=photos.find(p=>p.id===observed?.photo);
 const editing=pinEdit && pinEdit.id===observed?.id ? pinEdit : undefined;
 const visible=pins.filter(p=>all || !month || Number(p.date.slice(5,7))===month);
 const rows=blueprintRows(plants,pins);
 const monthName=month ? replayMonths[month-1] : '';
 const gallery=photos.filter(photo=>all||!month||Number(photo.date.slice(5,7))===month);
 const openedPhoto=gallery.find(photo=>photo.id===galleryPhoto);
 function choosePhoto(photo?:MemoryPhoto) {
  if(photo) setPhotoId(photo.id);
  photoSelect.current?.focus();
 }
 const width=dimensions?.length_feet,depth=dimensions?.width_feet;
 const ratio=width&&depth ? Math.max(1,Math.min(3,width/depth)) : dimensions?.diameter_inches ? 1 : 2;
 function changeChoice(id:string,value:string){
  setChoices(prev=>Object.fromEntries([...Object.entries(prev).filter(([key])=>key!==id),...((value==='keep'||value==='move')?[[id,value] as const]:[])]));
 }
 async function update(next:SeasonPin[],success:string){
  setSaving(true);
  try {
   const done=await onPins(next);
   setMessage(done?success:'The pin wasn’t saved. Refresh your garden and try again.');
   return done;
  }catch{
   setMessage('The pin wasn’t saved. Your original photos and garden are unchanged.');return false;
  }finally{setSaving(false);}
 }
 async function savePinEdit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!editing||!observed||saving||busy)return;
  if(await update(pins.map(p=>p.id===editing.id ? {...p,outcome:editing.outcome,x:editing.x,y:editing.y} : p),'Photo pin updated.'))setPinEdit(undefined);
 }
 async function pin(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!picked||saving||busy||pins.length>=100)return;
  const next:SeasonPin={id:crypto.randomUUID(),photo:picked.id,date:picked.date,plantId:plants.some(p=>p.id===plantId)?plantId:'',outcome,...position};
  if(await update([...pins,next],'Photo pin saved.')){setSelected(next.id);setGalleryPhoto(undefined);setAll(true);setPhotoId('');}
 }
 function initialChoice(row:(typeof rows)[number]){return row.tags.includes("Skip next year")?"":row.tags.includes("Shaded out")?"move":row.winner?"keep":"";}
 function createDraft(){
  const used:Record<string,'keep'|'move'>={};
  for(const row of rows){
   const {plant}=row;
   const current=choices[plant.id]??initialChoice(row);
   if(current) used[plant.id]=current;
  }
  const next=carryForward(plants,used,()=>crypto.randomUUID());
  setDraft(next);
  setMessage(next.length?'Blueprint drafted. The original bed is unchanged.':'Choose a plant to keep or move first.');
 }
 async function requestDraft(method:'GET'|'PUT',ids?:string[]){
  if(!context)throw Error('Open a source bed first.');
  const {data}=await supabase.auth.getSession();
  if(data.session?.user.id!==context.owner)throw Error('Sign in again to open this draft.');
  const params=new URLSearchParams({garden:context.garden,space:context.space,year:String(year+1)});
  const response=await fetch('/api/bed-drafts?'+params,{method,headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},cache:'no-store',
   ...(ids?{body:JSON.stringify({ids,version:accountDraft?.version??0})}:{})});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Could not read the draft.');
  return (result.record??null) as DraftRecord|null;
 }
 async function openBlueprint(){
  setView('blueprint');setMessage('');
  if(canSaveAccount){
   setDraftLoading(true);setDraftReady(false);
   try{setAccountDraft(await requestDraft('GET'));setDraftReady(true);}
   catch(e){setMessage(e instanceof Error?e.message:'Could not load the bed draft.');}
   finally{setDraftLoading(false);}
   return;
  }
  if(!example || savedDraft.length)return;
  try{
   const parsed=JSON.parse(window.localStorage.getItem(sampleKey(year+1))||'null');
   if (parsed?.year===year+1 && Array.isArray(parsed.plants)){
    setSavedDraft(parsed.plants.filter((p:DraftPlants[number])=>p?.placement==='keep' && p.status==='Planned' &&
      typeof p.id==='string' && typeof p.name==='string' && typeof p.variety==='string' && Number.isInteger(p.quantity)).slice(0,100));
   }
  }catch{}
 }
 async function activateDraft(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const title=bedName.trim();
  if(!accountDraft || !onCreateDraftBed || !destination || !title || creating || busy)return;
  setCreating(true);
  try {
   const done=await onCreateDraftBed(accountDraft.value,destination,title);
   if(done){setCreated(true);setCreateReview(false);}
   setMessage(done?'New bed created. Your original bed and saved draft are unchanged.':'No bed was created. Check the destination and try a unique bed name.');
  } catch {
   setMessage('No bed was created. Check your connection and try again.');
  } finally {setCreating(false);}
 }
 async function saveAccountDraft(){
  if(!draftReady||draftLoading)return;
  const ids=draft.filter(p=>p.placement==='keep').map(p=>p.sourceId);
  if(!ids.length)return;
  setDraftLoading(true);
  try{
   const record=await requestDraft('PUT',ids);
   if(!record)throw Error('Could not confirm the save. Reopen the blueprint to check.');
   setAccountDraft(record);setCreated(false);setCreateReview(false);setMessage('Private bed draft saved. Your original bed and Calendar were not changed.');
  }catch(e){setMessage(e instanceof Error?e.message:'Could not save the bed draft.');}
  finally{setDraftLoading(false);}
 }
 function saveSampleDraft(){
  if(!example)return;
  const next=draft.filter(p=>p.placement==='keep').map(({id,name,variety,quantity,spacing,category,placement})=>({
   id,name,variety,quantity,spacing,category,placement,planted:'',status:'Planned' as const,
  }));
  if(!next.length)return;
  setSavedDraft(next);
  try {
   localStorage.setItem(sampleKey(year+1),JSON.stringify({year:year+1,bed,plants:next}));
   setMessage('Sample bed draft saved in this browser. Your garden was not changed.');
  } catch {
   setMessage('Sample bed draft saved for this preview session only.');
  }
 }
 function downloadDraft(){
  const file={version:1,gardenYear:year+1,bed,dimensions:dimensions?{
   lengthFeet:dimensions.length_feet,widthFeet:dimensions.width_feet,diameterInches:dimensions.diameter_inches,
  }:undefined,plants:draft.map(({name,variety,quantity,spacing,category,planted,status,placement})=>({name,variety,quantity,spacing,category,planted,status,placement}))};
  const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`Garden-Atelier-${year+1}-blueprint.json`;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
 }
 function skip(id:string){
  setChoices(prev=>({...prev,[id]:''}));
 }
 return <section className={styles.memory} data-visual={!!canvas} aria-labelledby={panelId}>
  <div className={styles.head}><div><p>SEASON-TO-SEASON MEMORY</p><h3 id={panelId}>What happened here?</h3></div><span>{example?'Sample images':'Private to this garden'}</span></div>
  <div className={styles.tabs} role="group" aria-label="Season memory views">
   <button type="button" aria-pressed={view==='pins'} onClick={()=>{setView('pins');setMessage('');}}>Photo pins</button>
   <button type="button" aria-pressed={view==='blueprint'} onClick={openBlueprint}>Next year’s blueprint</button>
  </div>
  {view==='pins'?<>
   <div className={styles.story}>
   <div className={styles.canvasColumn}>
   <p className={styles.mapLabel}>{canvas ? 'Layout & bloom state' : 'Bed photo map'}</p>
   {canvas && <p className={styles.mapSubtitle}>Plant illustrations show estimated stages, not measured positions.</p>}
   <div className={styles.map} style={{aspectRatio:canvas ? undefined : ratio,borderRadius:dimensions?.diameter_inches && !canvas ? '50%' : undefined}} aria-label={'Photo map for '+bed}>
    {canvas}
    <button className={styles.placement} disabled={(!picked&&!editing)||saving||busy} type="button" aria-label={editing ? 'Move selected pin to center' : 'Set photo placement at center'} onClick={e=>{
     const box=e.currentTarget.getBoundingClientRect();
     const next=e.detail===0?{x:.5,y:.5}:{x:coordinate((e.clientX-box.left)/box.width),y:coordinate((e.clientY-box.top)/box.height)};
     if(editing)setPinEdit({...editing,...next}); else setPosition(next);
    }}>{(picked||editing)&&<span className={styles.mapHint}>{editing?'Tap to move pin':'Tap to place pin'}</span>}</button>
    {(picked||editing)&&<span aria-hidden="true" className={styles.target} style={{left:(editing||position).x*100+'%',top:(editing||position).y*100+'%'}}>+</span>}
    {visible.map(p=>{
     const photo=photos.find(f=>f.id===p.photo);
     return <button type="button" key={p.id} className={styles.pin} style={{left:Math.max(5,Math.min(95,p.x*100))+'%',top:Math.max(10,Math.min(90,p.y*100))+'%'}} aria-label={'Open photo pin: '+(photo?.name||'Missing photo')+' · '+p.outcome} onClick={()=>{setSelected(p.id);setPinEdit(undefined);setGalleryPhoto(undefined);if(window.matchMedia("(max-width: 874px)").matches)requestAnimationFrame(()=>pinPreview.current?.scrollIntoView({block:"nearest"}));}}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo?<img src={photo.src} alt=""/>:<span>!</span>}
     </button>;
    })}
   </div>
   {month&&<label className={styles.inline}><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Show all months’ pins</label>}
   {!visible.length&&<p>No pinned photos {all||!month?'yet':'this month'}.</p>}
   </div>
   <aside className={styles.photoSide} aria-label="Photo memories">
    <div className={styles.photoHead}>
      <div>
        <h4>{all || !monthName ? 'Photo memories' : monthName+' in the garden'}</h4>
        <p>{gallery.length} {gallery.length===1 ? 'photo' : 'photos'}</p>
      </div>
      <button type="button" className={styles.primary} onClick={()=>choosePhoto()}>+ Pin a journal photo</button>
    </div>
    {gallery.length ? <div className={styles.photoGrid}>
      {gallery.map(photo=>{
        const match=visible.find(pin=>pin.photo===photo.id);
        return <button type="button" key={photo.id} className={styles.photoCard}
          aria-pressed={photo.id===(observed?.photo||galleryPhoto)}
          onClick={()=>{setPinEdit(undefined);setSelected(match?.id);setGalleryPhoto(match?undefined:photo.id);}}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.src} alt="" loading="lazy" />
          <strong>{photo.name}</strong>
          <span data-outcome={match?.outcome}>{match?.outcome || photo.date}</span>
        </button>;
      })}
    </div> : <p className={styles.noPhotos}>No photos for this month. Choose another month or open Photo Journal to add one.</p>}
    {openedPhoto && <article className={styles.preview} aria-label="Journal photo preview">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={openedPhoto.src} alt={openedPhoto.name}/>
      <div><strong>{openedPhoto.name}</strong><p>{openedPhoto.date}</p>
        <button type="button" onClick={()=>choosePhoto(openedPhoto)}>Pin this photo</button>
        <button type="button" onClick={()=>setGalleryPhoto(undefined)}>Close photo</button>
      </div>
    </article>}
   {observed && <article ref={pinPreview} className={styles.preview} aria-label="Pinned photo preview">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {observedPhoto?<img src={observedPhoto.src} alt={observedPhoto.name}/>:<p>Photo unavailable. It may have been deleted or not synced here.</p>}
    <div><strong>{observedPhoto?.name||'Missing photo'}</strong><p>{observed.date} · {observed.outcome}</p>
    {!editing && <button type="button" disabled={busy||saving} onClick={()=>{const {id,outcome,x,y}=observed;setPinEdit({id,outcome,x,y});setMessage('');}}>Edit pin</button>}
    {editing && <form className={styles.form} onSubmit={savePinEdit} aria-label="Edit photo pin">
      <fieldset disabled={busy||saving}>
        <label>Outcome<select value={editing.outcome} onChange={e=>setPinEdit({...editing,outcome:e.target.value as Outcome})}>{outcomes.map(value=><option key={value}>{value}</option>)}</select></label>
        <div className={styles.coords}><label>Across the bed (%)<input type="number" min="0" max="100" value={Math.round(editing.x*100)} onChange={e=>setPinEdit({...editing,x:coordinate(+e.target.value/100)})}/></label><label>Down the bed (%)<input type="number" min="0" max="100" value={Math.round(editing.y*100)} onChange={e=>setPinEdit({...editing,y:coordinate(+e.target.value/100)})}/></label></div>
        <button type="submit" className={styles.primary}>Save pin changes</button> <button type="button" onClick={()=>setPinEdit(undefined)}>Cancel</button>
      </fieldset>
    </form>}
    <button type="button" onClick={()=>{setPinEdit(undefined);setSelected(undefined);}}>Close photo</button>
    <button type="button" disabled={busy||saving} onClick={async()=>{if(await update(pins.filter(p=>p.id!==observed.id),'Pin removed. The journal photo was not deleted.'))setSelected(undefined);}}>Remove pin</button></div>
   </article>}
   </aside>
   </div>
   <form className={styles.form} onSubmit={pin}>
    <label>Photo Journal photo<select ref={photoSelect} value={photoId} onChange={e=>setPhotoId(e.target.value)} required><option value="">Choose a photo</option>{photos.map(p=><option key={p.id} value={p.id}>{p.name} · {p.date}</option>)}</select></label>
    {!example && <button type="button" onClick={refresh}>Refresh journal photos on this device</button>}
    {status&&<p>{status}</p>}
    {!photos.length&&!status&&<p>No photos for this bed’s season yet. Open Photo Journal to add pictures, or <Link href="/season-replay-preview" className={styles.sampleLink}>try the sample Bed Replay</Link>.</p>}
    {picked&&<>
     <label>Related plant<select value={plantId} onChange={e=>setPlantId(e.target.value)}><option value="">Just the bed</option>{plants.map(p=><option key={p.id} value={p.id}>{label(p)}</option>)}</select></label>
     <fieldset><legend>What happened?</legend><div className={styles.tabs}>{outcomes.map(o=><button type="button" key={o} aria-pressed={outcome===o} onClick={()=>setOutcome(o)}>{o}</button>)}</div></fieldset>
     <div className={styles.coords}><label>Across the bed (%)<input type="number" min="0" max="100" value={Math.round(position.x*100)} onChange={e=>setPosition(p=>({...p,x:coordinate(+e.target.value/100)}))}/></label><label>Down the bed (%)<input type="number" min="0" max="100" value={Math.round(position.y*100)} onChange={e=>setPosition(p=>({...p,y:coordinate(+e.target.value/100)}))}/></label></div>
     <button type="submit" className={styles.primary} disabled={busy||saving||pins.length>=100}>Save photo pin</button>
    </>}
   </form>
  </>:<>
   <p><b>{year+1} blueprint · {bed}</b></p>
   {onRotationPlan&&<div className={styles.draft}>
    <p>Choose where crops move in the garden map’s Rotation Blueprint. It saves proposed placements in this browser without changing beds.</p>
    <button type="button" onClick={onRotationPlan}>Open garden rotation plan</button>
   </div>}
   <p>Review what thrived and what struggled before carrying plants forward. For next year, choose a different crop family where possible. Photos, old planting dates, and garden logs are not copied.</p>
   <div className={styles.rows}>{rows.map(({plant,tags,caution,winner})=><div key={plant.id} className={styles.row}>
    <div><strong>{label(plant)}</strong><p>{tags.length?tags.join(' · '):'No outcome recorded'}</p>{winner&&cropFamily(plant)&&<p>Thrived here · consider a bed that did not grow the {cropFamily(plant).toLowerCase()} family.</p>}{caution&&<p className={styles.caution}>{tags.includes('Skip next year')?'Marked to skip.':tags.includes('Shaded out')?'Consider a sunnier spot.':'Review timing or try cooler conditions.'}</p>}</div>
    <label><span className={styles.sr}>Decision for {label(plant)}</span><select value={choices[plant.id]??initialChoice({plant,tags,caution,winner})} onChange={e=>e.target.value?changeChoice(plant.id,e.target.value):skip(plant.id)}><option value="">Leave out</option><option value="keep">Keep in this bed</option><option value="move">Move</option></select></label>
   </div>)}</div>
   <button className={styles.primary} type="button" onClick={createDraft}>Build {year+1} draft</button>
   {draft.length>0&&<article className={styles.draft} aria-label={String(year+1)+' draft'}>
    <h4>{year+1} draft</h4><p>Original bed unchanged. Set future planting dates and destinations separately.</p>
    <ul>{draft.map(p=><li key={p.id}><b>{label(p)}</b> · {p.quantity} · {p.placement==='move'?'New spot to choose':'Keep in this bed'}</li>)}</ul>
    <div className={styles.draftActions}>
     {example&&<button className={styles.primary} type="button" disabled={!draft.some(p=>p.placement==='keep')} onClick={saveSampleDraft}>Save as {year+1} bed draft</button>}
     {canSaveAccount&&<button className={styles.primary} type="button" disabled={!draftReady||draftLoading||!draft.some(p=>p.placement==='keep')} onClick={()=>void saveAccountDraft()}>Save as {year+1} bed draft</button>}
     <button type="button" onClick={downloadDraft}>Download draft</button>
    </div>
    {(example||canSaveAccount)&&<p>Only “Keep in this bed” plants go into the saved draft. Move decisions stay in the download.</p> }
   </article>}
   {canSaveAccount&&draftLoading&&<p>Checking your private draft…</p>}
   {canSaveAccount&&accountDraft?.value.schema===1&&<article className={styles.savedBed} aria-label={`Saved ${year+1} bed draft`}>
    <h4>Saved {year+1} bed draft</h4>
    <p>Private draft · not an active garden bed</p>
    <ul>{accountDraft.value.plants.map(p=><li key={p.id}>{label(p)} · {p.quantity}</li>)}</ul>
    {onCreateDraftBed && !created && !createReview && <button className={styles.primary} type="button" disabled={busy} onClick={()=>{setDestination(draftGardens.length===1 ? draftGardens[0].id : '');setBedName(accountDraft.value.bed);setCreateReview(true);}}>Review and create a new bed</button>}
    {createReview && <form className={styles.form} aria-label="Create a new bed from this draft" onSubmit={activateDraft}>
      <p>This adds a new bed to a {accountDraft.value.year} garden. It won’t copy planting dates, photo pins, or journal entries.</p>
      {!draftGardens.length ? <p>Create a {accountDraft.value.year} garden in My Gardens first, then return to this draft.</p> : <>
        <label>Destination garden<select required value={destination} onChange={event=>setDestination(event.target.value)}><option value="">Choose a garden</option>{draftGardens.map(g=><option value={g.id} key={g.id}>{g.name}</option>)}</select></label>
        <label>New bed name<input required maxLength={100} value={bedName} onChange={event=>setBedName(event.target.value)}/></label>
        <button className={styles.primary} type="submit" disabled={busy||creating||!destination||!bedName.trim()}>{creating?'Creating bed…':'Create new bed'}</button>
      </>}
      <button type="button" disabled={creating} onClick={()=>setCreateReview(false)}>Cancel</button>
    </form>}
    {created && <p>New bed created. This draft is still saved.</p>}
   </article>}
   {example&&savedDraft.length>0&&<article className={styles.savedBed} aria-label={`Saved ${year+1} sample bed`}>
    <h4>Saved {year+1} sample bed</h4>
    <p>{bed} · {savedDraft.length} planned {savedDraft.length===1?'plant group':'plant groups'}</p>
    <ul>{savedDraft.map(p=><li key={p.id}>{label(p)} · {p.quantity}</li>)}</ul>
   </article>}
  </>}
  <p role="status">{message}</p>
 </section>;
}
