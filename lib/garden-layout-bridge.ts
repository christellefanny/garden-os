import { explicitSpace } from "./garden-progression.ts";
import type { Space } from "./garden.ts";

type Shape = {id:string;spaceId?:string;kind?:string};
export type LinkedLayout = {id:string;items:readonly Shape[]};

export function findSpaceOnLayout(spaceId:string,gardenId:string,spaces:readonly Space[],layouts:readonly LinkedLayout[],preferred?:string) {
  const scoped=spaces.filter(space=>space.garden_id===gardenId);
  if(!scoped.some(space=>space.id===spaceId))return;
  const ordered=[...layouts.filter(layout=>layout.id===preferred),...layouts.filter(layout=>layout.id!==preferred)];
  for(const layout of ordered){
    const matches=layout.items.filter(item=>!["Path","Wall"].includes(item.kind??"")&&explicitSpace(item,scoped)?.id===spaceId);
    if(matches.length===1)return {layout:layout.id,item:matches[0].id};
  }
}
export function readGardenLayoutEntry(params:URLSearchParams){
  if(params.get("view")!=="garden-layout"||params.get("layoutEntry")!=="saved")return null;
  const garden=params.get("garden");
  return garden?{garden,layout:params.get("layoutTarget")||undefined,item:params.get("layoutItem")||undefined}:null;
}
export function clearGardenLayoutEntry(params:URLSearchParams){
  for(const key of ["layoutEntry","layoutTarget","layoutItem"])params.delete(key);
}
