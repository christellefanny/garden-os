import {bedReplayAt,plantHasReplayYear,replayHarvestPlanning,replayMonths} from './bed-replay.ts';
import {timelineStart} from './harvest-timeline.ts';
import {readDetails,type Space} from './garden.ts';

export type GardenMonth={year:number;month:number};
export type ReplayOrigin={date:GardenMonth;art?:import('./illustrated-garden.ts').IllustratedBed;layout?:string;item?:string};
export function gardenMonths(sourceYear:number){
 return Array.from({length:15},(_,i)=>({year:i<3?sourceYear-1:sourceYear,month:i<3?10+i:i-2}));
}
export const monthLabel=({year,month}:GardenMonth)=>replayMonths[month-1]+' '+year;
export const replaySeason=(m:number)=>m===12||m<3?'winter':m<6?'spring':m<9?'summer':'fall';
const format=(value:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
export function mapCue(space:Space|undefined,sourceYear:number,date:GardenMonth,frost?:string|null){
 if(!space)return {label:'Not linked',detail:''};
 try{
  const {plants,entries,archived}=readDetails(space.notes);
  if(archived||!plants.length)return {label:'No crop records',detail:''};
  const current=plants.filter(p=>date.year===sourceYear||plantHasReplayYear(p,date.year,entries));
  if(!current.length)return {label:'No crop records for this year',detail:''};
  const crops=new Set(current.map(p=>p.name.trim().toLowerCase()));
  if(crops.size>1)return {label:'Mixed planting',detail:`${crops.size} crops · open Bed Replay`};
  const scores=current.map(p=>({p,r:bedReplayAt(p,date.year,date.month,frost,entries)}));
  if(new Set(scores.map(({r})=>r.label)).size>1)return {label:'Different growth stages',detail:current[0].name};
  const {p,r}=scores[0];
  const upcoming=replayHarvestPlanning(r,date.year,date.month);
  // Only a catalog-based estimate can tell us how its target date was calculated.
  // A saved bed date does not say whether someone sowed or transplanted.
  const method=p.plantingMethod==='transplant'?'Transplant outdoors':p.plantingMethod==='direct-sow'?'Direct sow outdoors':
    r.window?.basis==='Estimated from spring frost'&&r.timing ? timelineStart(r.timing).label : '';
  const target=method==='Transplant outdoors'?'Transplanting target':method==='Direct sow outdoors'?'Sow target':'Planting target';
  const detail=r.stage==='recorded'?'From garden log':r.stage==='harvest'?'Estimated · '+p.name:r.stage==='cool'?(r.window?.from?target+' '+format(r.window.from):p.name):p.variety||p.name;
  return {label:upcoming?.upcoming?'Harvest time is soon':r.label,detail:upcoming?.upcoming?'Estimate starts '+format(upcoming.first):detail};
 }catch{return {label:'Crop records unavailable',detail:''};}
}
export function explicitSpace(item:{id:string;spaceId?:string},spaces:readonly Space[]){
 const hits=spaces.filter(space=>{
  try{const details=readDetails(space.notes);return !details.archived&&(item.spaceId?space.id===item.spaceId:details.sourceLayoutId===item.id);}
  catch{return false;}
 });
 return hits.length===1?hits[0]:undefined;
}
