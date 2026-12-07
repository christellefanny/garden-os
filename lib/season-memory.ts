import type {Plant} from './garden.ts';
import {inPhotoCollection,type PhotoEntry} from './photo-cloud.ts';

export const outcomes=['Thrived','Shaded out','Bolted early','Save seeds','Skip next year'] as const;
export type Outcome=typeof outcomes[number];
export type SeasonPin={id:string;photo:string;date:string;plantId:string;x:number;y:number;outcome:Outcome};
export type MemoryPhoto={id:string;name:string;date:string;src:string};
export const coordinate=(n:number)=>Math.round(Math.max(0,Math.min(1,Number.isFinite(n)?n:.5))*1000)/1000;
export function isSeasonPin(value:unknown):value is SeasonPin {
 if(!value || typeof value!=='object') return false;
 const p=value as SeasonPin;
 return typeof p.id==='string' && p.id.length<=100 && typeof p.photo==='string' && p.photo.length<=200 &&
   typeof p.plantId==='string' && p.plantId.length<=100 && /^\d{4}-\d{2}-\d{2}$/.test(p.date) &&
   Number.isFinite(p.x) && p.x>=0&&p.x<=1 && Number.isFinite(p.y)&&p.y>=0&&p.y<=1 && outcomes.includes(p.outcome);
}
export async function photoFingerprint(entryId:string,blob:Blob) {
 const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return entryId.slice(entryId.indexOf(':')+1)+'|'+Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
}
export function eligibleMemoryEntries(entries:readonly PhotoEntry[],user:string,garden:string,space:string) {
 return entries.filter(e=>inPhotoCollection(e,user,undefined,garden) && (!e.spaceId || e.spaceId===space));
}
export function blueprintRows(plants:readonly Plant[],pins:readonly SeasonPin[]) {
 return plants.map(plant=>{
  const tags=[...new Set(pins.filter(p=>p.plantId===plant.id).map(p=>p.outcome))];
  const caution=tags.includes('Shaded out')||tags.includes('Bolted early')||tags.includes('Skip next year');
  return {plant,tags,caution,winner:tags.includes('Thrived')&&!caution};
 });
}
export function carryForward(plants:readonly Plant[],choices:Readonly<Record<string,'keep'|'move'>>,newId:()=>string) {
 return plants.flatMap(p=>{
  if (!choices[p.id])return [];
  const {name,variety,quantity,spacing,category,vaultPlantId}=p;
  return [{id:newId(),sourceId:p.id,name,variety,quantity,spacing,category,vaultPlantId,planted:'',status:'Planned' as const,placement:choices[p.id]}];
 });
}
