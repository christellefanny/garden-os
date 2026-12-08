'use client';
import {useState} from 'react';
import {rotationLabels,rotationSuggestion,sharesFamily,targetFor,type RotationChoices,type RotationRow} from '@/lib/garden-rotation';
import styles from './GardenRotation.module.css';

export default function GardenRotation({rows,year,choices,setChoices,save,draftView,setDraftView,onBed}:{rows:RotationRow[];year:number;choices:RotationChoices;setChoices:(c:RotationChoices)=>void;save:()=>boolean;draftView:boolean;setDraftView:(b:boolean)=>void;onBed?:(id:string)=>void}){
 const [message,setMessage]=useState('');
 const conflicts=new Set(Object.entries(rotationLabels(rows,choices)).filter(([,label])=>label==='Destination conflict').map(([id])=>id));
 if(!rows.some(r=>r.crop))return null;
 return <div className={styles.blueprint}>
  <div className={styles.head}><div><strong>{year} Rotation Blueprint</strong><p>Private draft in this browser · active beds unchanged</p></div>
   <div role="group" aria-label="Garden season view"><button type="button" aria-pressed={!draftView} onClick={()=>setDraftView(false)}>Current garden</button><button type="button" aria-pressed={draftView} onClick={()=>setDraftView(true)}>{year} draft</button></div>
  </div>
  <details open={draftView}>
   <summary>Plan next year’s beds</summary>
   <p>Rotate away from the same crop family when there’s a suitable bed. A different family does not guarantee disease-free soil.</p>
   <div className={styles.rows}>{rows.filter(r=>r.crop).map(row=>{
    const c=choices[row.id],target=targetFor(row.id,c),dest=rows.find(r=>r.id===target);
    const warns=dest&&sharesFamily(row,dest),shade=dest&&(row.outcomes.includes('Shaded out')||row.families.includes('Nightshade')||row.families.includes('Mallow'))&&dest.sun!=='Full sun';
    return <div key={row.id} className={styles.row}>
     {onBed?<button type="button" className={styles.jump} onClick={()=>onBed(row.id)}>{row.name}</button>:<strong>{row.name}</strong>}
     <p>{row.crop}{row.outcomes.length?' · '+row.outcomes.join(', '):''}</p>
     {row.outcomes.includes('Shaded out')&&<p>Look for a sunnier move.</p>}
     {row.outcomes.includes('Thrived')&&<p>Thrived · consider a different crop family in this bed next season.</p>}
     <label><span className="sr-only">Rotation choice for {row.name}</span><select value={c?.action==='move'&&c.target?'move:'+c.target:c?.action??''} onChange={e=>{
      const v=e.currentTarget.value;const next={...choices};if(!v)delete next[row.id];else if(v.startsWith('move:'))next[row.id]={action:'move',target:v.slice(5)};else if(v==='keep'||v==='omit'||v==='move')next[row.id]={action:v};
      setChoices(next);setMessage('');
     }}>
      <option value="">Not decided</option><option value="keep">Keep in this bed</option><option value="move">Move · choose a bed</option><option value="omit">Leave out</option>
      <optgroup label="Move to another bed">{rows.filter(r=>r.id!==row.id).map(r=><option key={r.id} value={'move:'+r.id}>{r.name}{sharesFamily(row,r)?' · same family':''}</option>)}</optgroup>
     </select></label>
     {target&&conflicts.has(target)&&<p className={styles.warning}>Destination already claimed.</p>}
     {warns&&<p className={styles.warning}>Same-family repeat.</p>}
     {shade&&<p className={styles.warning}>Check sun exposure before moving here.</p>}
    </div>;
   })}</div>
   <button type="button" onClick={()=>{setChoices(rotationSuggestion(rows,choices));setDraftView(true);setMessage('');}}>Suggest suitable moves</button>{' '}
   <button type="button" disabled={conflicts.size>0} onClick={()=>setMessage(save()?'Private rotation draft saved. Active beds are unchanged.':'Could not save this draft in this browser.')}>Save rotation draft</button>
   <p role="status">{message}</p>
  </details>
 </div>;
}
