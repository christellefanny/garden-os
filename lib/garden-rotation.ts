import {readDetails,type Plant,type Space} from './garden.ts';

export type PlanChoice={action:'keep'|'move'|'omit';target?:string;suggested?:true};
export type RotationRow={id:string;name:string;crop:string;families:string[];sun:string;outcomes:string[]};
export type RotationChoices=Record<string,PlanChoice>;
export function cropFamily(plant:Pick<Plant,'name'>){
 const name=plant.name.toLowerCase();
 if(/\b(tomato|tomatoes|peppers?|eggplants?|potato(?:es)?|tomatillo)\b/.test(name)&&!/sweet potato/.test(name))return 'Nightshade';
 if(/\b(garlic|onions?|leeks?|shallots?|chives?)\b/.test(name))return 'Allium';
 if(/\bokra\b/.test(name))return 'Mallow';
 if(/\b(beans?|peas?)\b/.test(name))return 'Legume';
 if(/\b(cucumbers?|squash|zucchini|melons?|pumpkins?)\b/.test(name))return 'Cucurbit';
 if(/\b(kale|cabbage|broccoli|radishes?|radish|cauliflower|turnips?)\b/.test(name))return 'Brassica';
 if(/\b(lettuce|endive|chicory)\b/.test(name))return 'Aster';
 if(/\b(carrots?|parsley|celery|dill)\b/.test(name))return 'Carrot family';
 return '';
}
export function rotationRows(spaces:readonly Space[],year:number):RotationRow[]{
 return spaces.flatMap(space=>{
  if(!['Raised Bed','In-ground Bed'].includes(space.type))return [];
  try{
   const d=readDetails(space.notes);
   if(d.archived)return [];
   const plantIds=new Set(d.plants.map(p=>p.id));
   return [{id:space.id,name:space.name,crop:[...new Set(d.plants.map(p=>p.name))].join(', '),
    families:[...new Set(d.plants.map(cropFamily))],sun:space.sun_exposure??'',
    outcomes:[...new Set((Array.isArray(d.seasonPins)?d.seasonPins:[]).filter(p=>p&&plantIds.has(p.plantId)&&p.date?.startsWith(year+'-')).map(p=>p.outcome))]}];
  }catch{return [];}
 });
}
export const targetFor=(id:string,choice?:PlanChoice)=>choice?.action==='keep'?id:choice?.action==='move'?choice.target:undefined;
export const sharesFamily=(a:RotationRow,b:RotationRow)=>a.families.some(f=>Boolean(f)&&b.families.includes(f));
const sunCrops=(a:RotationRow)=>a.families.includes('Nightshade')||a.families.includes('Mallow')||a.outcomes.includes('Shaded out');
export function rotationSuggestion(rows:readonly RotationRow[],choices:RotationChoices){
 const manual=Object.fromEntries(Object.entries(choices).filter(([,choice])=>!choice.suggested));
 const reserved=new Set(Object.entries(manual).map(([id,c])=>targetFor(id,c)).filter(Boolean));
 const assigned=new Map<string,RotationRow>();
 function match(source:RotationRow,seen:Set<string>):boolean{
  for(const dest of rows){
   if(dest.id===source.id||reserved.has(dest.id)||seen.has(dest.id)||sharesFamily(source,dest)||dest.families.includes('')||
      (sunCrops(source)&&dest.sun!=='Full sun'))continue;
   seen.add(dest.id);
   const current=assigned.get(dest.id);
   if(current&&!match(current,seen))continue;
   assigned.set(dest.id,source);return true;
  }
  return false;
 }
 const free=rows.filter(row=>row.crop&&!manual[row.id]).sort((a,b)=>Number(sunCrops(b))-Number(sunCrops(a)));
 for(const row of free)if(row.families.length&&!row.families.includes('')&&!row.outcomes.includes('Skip next year'))match(row,new Set());
 const result={...manual};
 for(const row of free)result[row.id]={action:row.outcomes.includes('Skip next year')?'omit':'move',suggested:true};
 for(const [target,source] of assigned)result[source.id]={action:'move',target,suggested:true};
 return result;
}
export function readRotation(raw:string|null,rows:readonly RotationRow[]):RotationChoices{
 try{
  const value=JSON.parse(raw??'null');
  if(value?.schema!==1||!value.choices||typeof value.choices!=='object')return {};
  return Object.fromEntries(rows.flatMap(row=>{
   const choice=value.choices[row.id] as PlanChoice|undefined;
   if(!choice||!['keep','move','omit'].includes(choice.action)||!row.crop)return [];
   return [[row.id,{action:choice.action,...(choice.suggested===true?{suggested:true as const}:{}),...(choice.action==='move'&&rows.some(d=>d.id===choice.target&&d.id!==row.id)?{target:choice.target}:{})}]];
  }));
 }catch{return {};}
}
export function rotationLabels(rows:readonly RotationRow[],choices:RotationChoices){
 const labels:Record<string,string>={};
 for(const dest of rows){
  const incoming=rows.filter(row=>row.crop&&targetFor(row.id,choices[row.id])===dest.id);
  labels[dest.id]=incoming.length>1?'Destination conflict':incoming[0]?.crop??'Open in draft';
 }
 return labels;
}
