import type { Entry, Plant } from './garden.ts';
import { normalizePlantTimingName, plantTimingRows, timingDateWindow, type PlantTiming } from './harvest-bloom.ts';
import { dateKey, plantingTimeline, timelineFrost } from './harvest-timeline.ts';

export const replayMonths = ['January','February','March','April','May','June','July','August','September','October','November','December'] as const;
export type ReplayPlant = Pick<Plant,'id'|'name'|'variety'|'quantity'|'planted'|'status'|'category'> & { previewEnd?:string; seasonYear?:number; cleared?:string };
type Stage = 'cool' | 'waiting' | 'young' | 'growing' | 'flower' | 'harvest' | 'mature' | 'finished' | 'unknown' | 'recorded';
type Window = { from:string; to:string; first?:string; last?:string; basis:string };
const stamp = (year:number,month:number,date:number) => dateKey(new Date(Date.UTC(year,month-1,date)));
const daysSince = (from:string,to:string) => Math.floor((Date.parse(to)-Date.parse(from))/86400000);
const warmCrops=new Set(['amish-paste','tomato','roma','cherry-tomato','basil','bell-pepper','catalog-okra','catalog-habanero-pepper','catalog-serrano-pepper','catalog-scotch-bonnet-pepper']);
export const replaySeedlingArt:Readonly<Record<string,string>>={
 'amish-paste':'amish-paste','zinnias':'zinnias','bush-beans':'bush-beans',
 'full-size-carrots':'full-size-carrots','alaska-shasta-daisy':'alaska-shasta-daisy',
};
export const warmingGuide='https://extension.umn.edu/about/our-stories/news/yard-and-garden/a-minnesota-guide-to-garden-timing';
export const pansyGuide='https://hgic.clemson.edu/factsheet/pansies-and-johnny-jump-ups/';
export const fallGuide='https://extension.illinois.edu/blogs/garden-scoop/2021-07-31-fall-vegetable-gardening';
export const northernPlantingGuide='https://extension.illinois.edu/gardening/when-plant';
const northernWindows={
 'bush-beans':['07-30','08-14'], broccoli:['07-15','07-30'], radish:['08-15','09-15'], lettuce:['07-15','09-15'],
};
const successionIds=['radish','lettuce','broccoli','bush-beans'] as const;
export type ReplayRegion='northern-il';

const timingById=new Map(plantTimingRows.map(row=>[row.id,row]));
const displayDate=(value:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
const normalize = (name:string) => normalizePlantTimingName(name);
const rowsByName = new Map(plantTimingRows.flatMap(row=>[row.name,...row.aliases||[]].map(name=>[normalize(name),row] as const)));
function validDate(value:string|undefined, year:number) {
  if (!value || !value.startsWith(year+'-') || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const date = new Date(value+'T00:00:00Z');
  if (Number.isFinite(+date) && dateKey(date)===value) return value;
}
function findTiming(plant:ReplayPlant) {
  const {name,variety}=plant;
  const specific = variety && [name+' '+variety,variety+' '+name].map(k=>rowsByName.get(normalize(k))).find(Boolean);
  return specific || rowsByName.get(normalize(name));
}
function carryFallGarlic(plant:ReplayPlant,timing:PlantTiming|undefined,year:number) {
  const start=validDate(plant.planted,year-1);
  return timing?.id==='garlic' && start && start.slice(5)>='09-01'
    && (!plant.cleared || plant.cleared>=stamp(year,1,1))
    && (plant.seasonYear===year || (plant.seasonYear==null && plant.status==='Growing')) ? start : undefined;
}
export function plantHasReplayYear(plant:ReplayPlant,year:number,log:readonly Entry[]=[]) {
  return Boolean(validDate(plant.planted,year) || validDate(plant.cleared,year) ||
    carryFallGarlic(plant,findTiming(plant),year) ||
    log.some(entry=>entry.plantId===plant.id && validDate(entry.date,year)));
}
function replayWindow(plant:ReplayPlant,timing:PlantTiming|undefined,year:number,frost?:string|null,previewStart?:string):Window|undefined {
  const preview=validDate(previewStart,year);
  const inBed=preview || validDate(plant.planted,year);
  if (inBed) {
    const range=timing&&timingDateWindow(timing,inBed);
    return {from:inBed,to:inBed,first:range&&dateKey(range.first),last:range&&dateKey(range.last),
      basis:preview ? 'Preview planting date' : 'Saved bed planting date'};
  }
  const carried=carryFallGarlic(plant,timing,year);
  if (carried) {
    return {from:carried,to:carried,first:stamp(year,7,1),last:stamp(year,7,31),
      basis:'Fall-planted garlic · summer harvest estimate; check bulb and leaf maturity'};
  }
  // A planting date from another year must not be silently reused in this replay.
  if (plant.planted || plant.status!=='Planned' || !timing || !timelineFrost(year,frost)) return;
  const estimate=plantingTimeline(timing,'',frost,new Date(Date.UTC(year,0,1))).dated;
  if(!estimate?.suggested)return;
  return {from:dateKey(estimate.plantFrom),to:dateKey(estimate.plantTo),
    first:dateKey(estimate.first),last:dateKey(estimate.last),basis:'Estimated from spring frost'};
}
export function replaySuccession(year:number,month:number,cleared:string,fallFrost?:string|null,region?:ReplayRegion,proposed?:string) {
  if (!validDate(cleared,year)) return;
  const frost=timelineFrost(year,fallFrost);
  const defaultStart=stamp(year,month,15);
  const earliest=new Date(cleared+'T00:00:00Z');
  earliest.setUTCDate(earliest.getUTCDate()+1);
  const available=dateKey(earliest);
  const from=validDate(proposed,year) && proposed!>=available ? proposed! : [available,defaultStart].sort()[1];
  if (!frost) return;
  const days=daysSince(from,dateKey(frost));
  const crops=successionIds.flatMap(id=>{
    const row=timingById.get(id);
    if (!row || (id==='broccoli' ? region!=='northern-il' || row.start!=='From transplanting outdoors' : row.start!=='From sowing outdoors')) return [];
    const regional=region==='northern-il' && northernWindows[id];
    if(regional && (from.slice(5)<regional[0] || from.slice(5)>regional[1]))return [];
    const window=timingDateWindow(row,from);
    if (!window) return [];
    const first=dateKey(window.first),last=dateKey(window.last);
    const margin=daysSince(last,dateKey(frost));
    return margin>0 ? [{row,first,last,margin,method:id==='broccoli'?'Transplant':'Sow'}] : [];
  });
  return {from,earliest:available,days,crops,pansy:days>0 && month>=8 ? timingById.get('pansies') : undefined};
}
export function bedReplayAt(plant:ReplayPlant, year:number, month:number, frost?:string|null, log:readonly Entry[]=[], dates?:{start?:string;end?:string}) {
  const firstDay=stamp(year,month,1),lastDay=stamp(year,month+1,0);
  const timing=findTiming(plant), window=replayWindow(plant,timing,year,frost,dates?.start);
  const rawEnd=validDate(dates?.end || plant.cleared || plant.previewEnd,year);
  const end=rawEnd && (!window || rawEnd>=window.from) ? rawEnd : undefined;
  const recordedHarvest=log.some(e=>e.kind==='Harvest' && e.plantId===plant.id && e.date>=firstDay && e.date<=lastDay);
  const mid=stamp(year,month,15);
  let art:'seedling'|'mature'|'hidden'='hidden';
  const stage = (stage:Stage,label:string,caption:string) => ({stage,label,caption,timing,window,end,art});
  if(recordedHarvest) { art='mature'; return stage('recorded','Harvest logged','From your garden log this month.'); }
  if(end && end<firstDay) return stage('finished','Open spot','The preview’s finish date has passed. Check what can still grow this season.');
  if(end && end<=lastDay) { art=window && mid>=window.from ? 'mature' : 'hidden'; return stage('finished','Finishing this month','Open spot after the preview’s finish date.'); }
  if(plant.status==='Finished' && !end) return stage('unknown','Finished · date unknown','Set a preview finish date to place the gap on the timeline.');
  const spring=timelineFrost(year,frost);
  if (((timing && warmCrops.has(timing.id)) || /\b(?:pepper|okra|tomato)s?\b/i.test(plant.name)) && plant.status==='Planned' && (month===4||month===5) && (spring||(/\b(?:peppers?|okra)\b/i.test(plant.name) && window && window.from>lastDay))
      && (!plant.planted || validDate(plant.planted,year) || validDate(dates?.start,year))) {
    const target=window?.from ?? (spring?dateKey(new Date(+spring+14*86400000)):undefined);
    if (target && mid<target) return stage('cool','Waiting for warm soil',
      `Check soil warmth and overnight lows before planting.${(!spring||target>dateKey(spring)) ? ' Outdoor target: '+displayDate(target)+' (estimate).' : ''}`);
  }
  if(!window) return stage('unknown','Timing not available','Add a preview planting date or check the seed packet.');
  if(timing?.id==='garlic' && window.from.slice(0,4)!==String(year) && month<=5) { art=month<=2?'hidden':'mature'; return stage('growing','Overwintered garlic',window.basis); }
  if(window.from>lastDay) return stage('waiting','Not planted yet',
    `${window.basis==='Saved bed planting date' ? 'Planted later that year' : window.basis}: ${displayDate(window.from)}.`);
  if(timing?.id==='garlic' && month>=11 && window.from<=lastDay && window.from.slice(0,4)===String(year) && window.from.slice(5)>='09-01') {
    art='mature';
    return stage('growing','Overwintering',`Planted ${displayDate(window.from)}, ${year}. Spring growth and summer harvest are estimates.`);
  }
  const early=daysSince(window.to,mid)<=28;
  art=early ? 'seedling' : 'mature';
  if(window.first && window.last && window.first<=lastDay && window.last>=firstDay) {
    art='mature';
    const flower=/bloom/i.test(timing?.event||'');
    return stage(flower?'flower':'harvest',flower?'First blooms expected':'First harvest expected',window.basis);
  }
  if(window.last && window.last<firstDay) return stage('mature','Past first maturity estimate','Actual harvest or bloom length may vary.');
  if(daysSince(window.to,lastDay)<=28) return stage('young','Getting established',window.basis);
  return stage('growing',window.first?'Growing':'Growing · maturity not dated',window.basis);
}
const liftAtHarvest = new Set(['garlic','full-size-carrots','radish','beet','onion','potato']);
export function replayHarvestPlanning(result:ReturnType<typeof bedReplayAt>,year:number,month:number) {
  const first=result.window?.first,last=result.window?.last;
  if(result.end || !first || !last || !result.timing || !liftAtHarvest.has(result.timing.id)) return;
  if(!['young','growing','harvest','mature'].includes(result.stage)) return;
  const firstDay=stamp(year,month,1),lastDay=stamp(year,month+1,0);
  if(last<firstDay || first>stamp(year,month+2,0)) return;
  const midpoint=dateKey(new Date(Date.parse(first)+Math.floor(daysSince(first,last)/2)*86400000));
  return {first,last,upcoming:first>lastDay,exampleClear:midpoint<firstDay?firstDay:midpoint};
}
export const sampleReplayPlants:ReplayPlant[]=[
 {id:'tomato',name:'Tomato',variety:'Amish Paste',quantity:2,planted:'2027-05-29',status:'Planned'},
 {id:'zinnia',name:'Zinnia',variety:'',quantity:3,planted:'2027-05-26',status:'Planned'},
 {id:'peas',name:'Snap peas',variety:'',quantity:4,planted:'2027-04-15',status:'Planned',previewEnd:'2027-07-02'},
 {id:'basil',name:'Basil',variety:'',quantity:2,planted:'2027-06-05',status:'Planned'},
];
