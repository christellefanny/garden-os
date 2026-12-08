import type {Plant,Space,SpaceDetails} from './garden.ts';

export type KeptPlant={id:string;name:string;variety:string;quantity:number;spacing:number;category?:string;planted:'';status:'Planned';placement:'keep'};
export type BedDraft={schema:1;year:number;bed:string;dimensions:{lengthFeet:number|null;widthFeet:number|null;diameterInches:number|null};plants:KeptPlant[]};
export type DraftRecord={version:number;value:BedDraft};
export const draftKey=(owner:string,space:string,year:number)=>`garden-os-bed-draft-${owner}-${space}-${year}`;
export function keepRows(plants:readonly Plant[],ids:readonly string[]):KeptPlant[]{
 const chosen=new Set(ids);
 return plants.filter(p=>chosen.has(p.id)).map(({id,name,variety,quantity,spacing,category})=>({id,name,variety,quantity,spacing,category,planted:'',status:'Planned',placement:'keep'}));
}

// Copy only the saved blueprint's kept plant groups, never past dates, logs, or pins.
export function materializeBedDraft(source:Space,draft:BedDraft,name:string,id:()=>string):Omit<Space,'id'|'garden_id'|'updated_at'>{
 const details:SpaceDetails={garden_os:1,notes:'',entries:[],plants:draft.plants.map(p=>({
  id:id(),name:p.name,variety:p.variety,quantity:p.quantity,spacing:p.spacing,category:p.category,planted:'',status:'Planned',
 }))};
 return {name,type:source.type,length_feet:draft.dimensions.lengthFeet,width_feet:draft.dimensions.widthFeet,
  diameter_inches:draft.dimensions.diameterInches,depth_feet:source.depth_feet,sun_exposure:null,irrigation:null,
  soil_type:null,notes:JSON.stringify(details)};
}
