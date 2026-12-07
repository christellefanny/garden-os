import type {Plant} from './garden.ts';

export type KeptPlant={id:string;name:string;variety:string;quantity:number;spacing:number;category?:string;planted:'';status:'Planned';placement:'keep'};
export type BedDraft={schema:1;year:number;bed:string;dimensions:{lengthFeet:number|null;widthFeet:number|null;diameterInches:number|null};plants:KeptPlant[]};
export type DraftRecord={version:number;value:BedDraft};
export const draftKey=(owner:string,space:string,year:number)=>`garden-os-bed-draft-${owner}-${space}-${year}`;
export function keepRows(plants:readonly Plant[],ids:readonly string[]):KeptPlant[]{
 const chosen=new Set(ids);
 return plants.filter(p=>chosen.has(p.id)).map(({id,name,variety,quantity,spacing,category})=>({id,name,variety,quantity,spacing,category,planted:'',status:'Planned',placement:'keep'}));
}
