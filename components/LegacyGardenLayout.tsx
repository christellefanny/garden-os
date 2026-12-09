"use client";
import { useRef,useState,type ReactNode } from "react";
import Image from "next/image";
import {readDetails, type Space, type Plant} from "@/lib/garden";
import BlankGardenLayout, {loadCustomLayouts} from "@/components/BlankGardenLayout";
import InteriorHeader from "@/components/InteriorHeader";
import Dialog from "@/components/ui/Dialog";
import {initialLayout, nineBedLayout, linkedLayoutSpaces, differsFromGardenArtwork, type Bed} from "@/lib/garden-layout";
import styles from "./LegacyGardenArtwork.module.css";
import GardenArtworkCrop from "./GardenArtworkCrop";
import MapBedReplayPanel from "./MapBedReplayPanel";
import GardenProgression from "./GardenProgression";
import {artBed,gardenArtwork,areas} from "@/lib/illustrated-garden";
import {explicitSpace,mapCue,type GardenMonth,type ReplayOrigin} from "@/lib/garden-progression";
import progressionStyles from "./GardenProgression.module.css";

// Reuse the original Garden View's own textures. Each crop excludes the picture's
// baked-in labels; names and all bed geometry are drawn from the saved layout.
const originalGardenArt="/Garden%20Artwork.webp";
const photoCrops: Record<string, readonly string[]> = {
 flowers:["146 45 277 87","576 41 302 89"],
 herbs:["45 155 103 205","38 427 104 246"],
 garlic:["217 162 158 137"],
 "green-peppers":["446 174 176 125"],
 okra:["692 162 171 136"],
 "tomatoes-left":["213 408 165 117"],
 "tomatoes-middle":["452 404 174 117"],
 "hot-peppers-right":["701 416 172 108"],
 "hot-peppers-bottom":["449 688 130 89","817 687 93 89"],
};
function ArtworkCrop({crop}:{crop:string}) {
 return <svg viewBox={crop} preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={styles.artworkCrop}>
   <image href={originalGardenArt} width="990" height="841"/>
 </svg>;
}
function GardenBedArt({bed}:{bed:Bed}){
 const crops=photoCrops[bed.id]??photoCrops.herbs;
 return <span className={`${styles.bedArtwork} ${bed.id==="herbs"?styles.verticalArtwork:""}`} aria-hidden="true">
   {crops.map(crop=><ArtworkCrop crop={crop} key={crop}/>)}
 </span>;
}
export default function LegacyGardenLayout({userId,gardenId,gardenName,initialBedId,spaces,onOpenSpace,onReplay,renderReplay,year,frost,mapDate,onMapDate,rotationPanel,draftLabels,reopenLayout,onClose,onCreateSpaces,onNewLayout,onBackToGarden}:{userId:string;gardenId:string;gardenName:string;initialBedId?:string;spaces:Space[];reopenLayout?:string;rotationPanel?:ReactNode;draftLabels?:Record<string,string>;year?:number;frost?:string|null;mapDate?:GardenMonth;onMapDate?:(date:GardenMonth)=>void;onReplay?:(spaceId:string,origin:ReplayOrigin)=>void;renderReplay?:(spaceId:string,origin:ReplayOrigin)=>ReactNode;onOpenSpace:(spaceId:string)=>void;onClose:()=>void;onNewLayout?:()=>void;onBackToGarden?:()=>void;onCreateSpaces:(beds:Bed[],excludePeppers?:boolean)=>Promise<number|null>}){
 const customKey=`garden-os-custom-layouts-v1-${userId}-${gardenId}`;
 const selectionKey=`garden-os-layout-selection-${userId}-${gardenId}`;
 const [customLayouts,setCustomLayouts]=useState(()=>loadCustomLayouts(customKey));
 const [layoutSelection,setLayoutSelection]=useState(()=>{if(reopenLayout==="original")return "original";try{const saved=localStorage.getItem(selectionKey);return loadCustomLayouts(customKey).some(layout=>layout.id===saved)?saved!:"original";}catch{return "original";}});
 function selectLayout(id:string){setLayoutSelection(id);if(id!=="new"){try{localStorage.setItem(selectionKey,id);}catch{/* Selection still works for this visit. */}}}
 const customOpen=layoutSelection!=="original";
 const originalNameKey=`garden-os-original-layout-name-${userId}-${gardenId}`;
 const [originalName,setOriginalName]=useState(()=>{try{return localStorage.getItem(originalNameKey)||"Original nine-bed layout";}catch{return "Original nine-bed layout";}});
 const [renaming,setRenaming]=useState(false),[renameName,setRenameName]=useState(""),[renameError,setRenameError]=useState("");
 const layoutName=layoutSelection==="original"?originalName:customLayouts.find(layout=>layout.id===layoutSelection)?.name;
 function renameLayout(){const name=renameName.trim();if(!name){setRenameError("Enter a layout name.");return;}try{if(layoutSelection==="original"){localStorage.setItem(originalNameKey,name);setOriginalName(name);}else{const next=customLayouts.map(layout=>layout.id===layoutSelection?{...layout,name}:layout);localStorage.setItem(customKey,JSON.stringify(next));setCustomLayouts(next);}setRenaming(false);}catch{setRenameError("Could not save the name in this browser. Try again.");}}

 const storageKey=`garden-os-layout-2027-${userId}-${gardenId}`;
 const [beds,setBeds]=useState<Bed[]>(()=>{if(typeof window==="undefined")return initialLayout;try{const saved=JSON.parse(localStorage.getItem(storageKey)||"null");return nineBedLayout(saved);}catch{return initialLayout;}});
 const [photoReady,setPhotoReady]=useState(false); const [selected,setSelected]=useState(initialBedId||"garlic"); const [editing,setEditing]=useState(false); const [notice,setNotice]=useState("");
 const [importOpen,setImportOpen]=useState(false), [importing,setImporting]=useState(false), [importMessage,setImportMessage]=useState("");
 const panelRef=useRef<HTMLElement>(null);
 const changedArtwork=differsFromGardenArtwork(beds);
 const useOriginalArtwork=!editing&&!changedArtwork;
 const hasPhoto=useOriginalArtwork&&photoReady;
 const liveGarden=!hasPhoto;
 const importBeds=beds.filter(b=>!/pepper/i.test(`${b.id} ${b.name}`));
 async function createSpaces(){setImporting(true);setImportMessage("");try{const count=await onCreateSpaces(importBeds);setImportMessage(count===null?"Could not save the spaces. Check your connection and try again.":count===0?"These spaces are already in your garden. No duplicates added.":`${count} growing spaces saved to ${gardenName}.`);}catch{setImportMessage("Could not save the spaces. Try again.");}finally{setImporting(false);}}
 const active=beds.find(b=>b.id===selected);
 const links=linkedLayoutSpaces(beds,spaces);
 const rawLinks=beds.map(b=>[b.id,explicitSpace(b,spaces)] as const);
 const linksForReplay=new Map(rawLinks.filter(([,space])=>space&&rawLinks.filter(([,other])=>other?.id===space.id).length===1));
 const labelFor=(b:Bed,space?:Space)=>editing||b.name!==initialLayout.find(base=>base.id===b.id)?.name?b.name:space?.name||b.name;
 const linkedSpace=active?linksForReplay.get(active.id):undefined;
 const suggestedSpace=active&&!active.spaceId&&!linkedSpace?links.get(active.id):undefined;
 let linkedPlants:Plant[]=[], recordError="";
 if(linkedSpace){try{linkedPlants=readDetails(linkedSpace.notes).plants;}catch(error){recordError=error instanceof Error?error.message:"Could not read plants.";}}

 function openBed(b:Bed){
  setSelected(b.id);
  const space=linksForReplay.get(b.id);
  if(!editing&&space&&mapDate&&onReplay&&!renderReplay)onReplay(space.id,{date:mapDate,art:artBed(b.id),layout:"original"});
  else if(!editing&&space&&renderReplay&&window.matchMedia("(max-width:1150px)").matches)requestAnimationFrame(()=>panelRef.current?.focus());
 }
 function update(next:Bed[]){setBeds(next);try{localStorage.setItem(storageKey,JSON.stringify(next));setNotice("Layout saved. Check cloud synchronization in Settings.");}catch{setNotice("Storage unavailable; layout is only saved for this visit.");}}
 function change(field:keyof Bed,value:string){
  if(!active)return;
  update(beds.map(b=>b.id===active.id?{
   ...b,
   [field]:["x","y","w","h"].includes(field)?Number(value):value
  }:b));
 }
 return <><div className="interior-page layout-page">{onBackToGarden&&<button type="button" onClick={onBackToGarden} className="seasonal-link mb-3 min-h-11 rounded-lg px-2 font-semibold">← Back to {gardenName}</button>}<InteriorHeader title="Garden Layout" eyebrow="See the whole garden" description="Your saved plans, connected beds, and the plants that belong in each space."/>
 {renaming&&<Dialog title="Rename layout" onClose={()=>setRenaming(false)}><form onSubmit={event=>{event.preventDefault();renameLayout();}}><label className="block text-sm font-bold">Layout name<input required maxLength={100} value={renameName} onChange={event=>setRenameName(event.target.value)} className="seasonal-input mt-2 w-full rounded-xl border p-3"/></label>{renameError&&<p role="alert" className="mt-3 text-sm">{renameError}</p>}<button type="submit" className="seasonal-button mt-5 min-h-11 rounded-xl px-4 py-3 font-bold text-white">Save name</button></form></Dialog>}
 <div className="layout-collection">
 <div className="layout-switcher"><nav aria-label="Saved garden layouts" className="layout-tab-list">{[{id:"original",name:originalName},...customLayouts].map(layout=><button type="button" key={layout.id} aria-current={layoutSelection===layout.id?"page":undefined} onClick={()=>selectLayout(layout.id)} className={`layout-tab ${layoutSelection===layout.id?"is-active":""}`}>{layout.name}</button>)}</nav></div>
 <div className="min-w-0">
 {customOpen ? <BlankGardenLayout key={layoutSelection==="new"?"new":`saved-${layoutName}`} userId={userId} gardenId={gardenId} spaces={spaces} onOpenSpace={onOpenSpace} rotationPanel={rotationPanel} draftLabels={draftLabels} onReplay={onReplay} renderReplay={renderReplay} year={year} frost={frost} mapDate={mapDate} onMapDate={onMapDate} onBack={onClose} initialItemId={initialBedId} selectedLayoutId={layoutSelection} onSelectLayout={selectLayout} onNewLayout={onNewLayout} onLayoutsChange={setCustomLayouts} onRename={()=>{setRenameName(layoutName??"");setRenameError("");setRenaming(true);}} onCreateSpaces={beds=>onCreateSpaces(beds,false)}/> : <section className="layout-plan">
 {importOpen && <Dialog title="Create growing spaces from layout" onClose={()=>{if(!importing)setImportOpen(false);}}>
 <p className="seasonal-muted">Save these beds to {gardenName}. Pepper beds are excluded. Existing matching spaces will be kept.</p>
 <ul className="my-4 list-disc space-y-2 pl-5">{importBeds.map(b=><li key={b.id}>{b.name}{beds.filter(other=>other.name===b.name).length>1 ? ` (${beds.filter(other=>other.name===b.name).indexOf(b)+1})`:""}</li>)}</ul>
 <p className="seasonal-muted text-sm">Dimensions stay blank because the map has no real measurements. Add them in My Garden to estimate capacity. Flower and herb borders start as in-ground beds; other beds start as raised beds. You can edit the type later. Planting notes are carried over; plant counts are not guessed.</p>
 <button type="button" disabled={importing || !importBeds.length} onClick={createSpaces} className="seasonal-button mt-5 rounded-xl px-4 py-3 font-bold text-white disabled:opacity-50">{importing?"Saving…":"Save growing spaces"}</button>
 {importMessage&&<p role="status" className="mt-4 text-sm">{importMessage}</p>}
 </Dialog>}

 <div className="layout-title-bar"><div className="flex items-center gap-4"><div><h2 className="editorial-title seasonal-heading text-4xl">{originalName}</h2><p className="seasonal-muted mt-1">Connected growing spaces for {gardenName}.</p></div></div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>{setRenameName(originalName);setRenameError("");setRenaming(true);}} className="seasonal-outline min-h-11 rounded-xl border px-4 py-3 font-semibold">Rename layout</button><button type="button" onClick={()=>onNewLayout?onNewLayout():selectLayout("new")} className="seasonal-outline min-h-11 rounded-xl border px-4 py-3 font-semibold">Create a layout</button><button onClick={()=>{setImportOpen(true);setImportMessage("");}} disabled={gardenId === "planning"} className="seasonal-button rounded-xl px-4 py-3 font-semibold text-white disabled:opacity-50">Create growing spaces</button><button onClick={()=>setEditing(!editing)} className="seasonal-outline rounded-xl border px-4 py-3 font-semibold">{editing?"Done editing":"✎ Edit Layout"}</button><button onClick={onClose} className="seasonal-outline rounded-xl border px-4 py-3 font-semibold">← Back</button></div></div>
 {rotationPanel}
 <div className="layout-map-workspace">
 <nav aria-label="Select a garden bed" className="layout-bed-tabs">{beds.map(b=><button key={b.id} aria-pressed={selected===b.id} onClick={()=>setSelected(b.id)}>{b.name}</button>)}</nav>
 <div className={`layout-map-panel ${styles.layoutCueWidth}`}>
 {!draftLabels&&year&&mapDate&&onMapDate&&!editing&&<GardenProgression year={year} date={mapDate} onDate={onMapDate}/>}
 <div role="group" aria-label="Current illustrated garden layout"
   className={`relative w-full overflow-hidden ${useOriginalArtwork?"aspect-[3/2]":"aspect-[990/841]"} ${styles.gardenGround}`}>
 {liveGarden&&<><div className={styles.stoneEdge} aria-hidden="true"><ArtworkCrop crop="1 165 21 526"/></div>
   <div className={styles.grassEdge} aria-hidden="true"><ArtworkCrop crop="950 321 33 329"/></div></>}
 {useOriginalArtwork&&<Image fill sizes="(max-width: 1279px) 90vw, 55vw" src={gardenArtwork}
   alt="Watercolor garden map, showing representative mature plants" className="absolute inset-0 h-full w-full object-fill"
   onLoad={()=>setPhotoReady(true)} onError={()=>setPhotoReady(false)}/>}
 {beds.map(b=>{
   const id=artBed(b.id), space=linksForReplay.get(b.id), cue=draftLabels&&space?{label:draftLabels[space.id]??"Not in draft",detail:""}:mapDate&&year&&!editing?mapCue(space,year,mapDate,frost):null;
   const area=hasPhoto&&id?areas[id]:undefined;
   return <button type="button" key={b.id} onClick={()=>openBed(b)} aria-label={space&&onReplay&&!editing?`Bed Replay for ${space.name}`:`Select ${b.name}`}
     aria-describedby={cue?`stage-${b.id}`:undefined} className={`group absolute overflow-hidden text-center hover:brightness-110 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-200 ${hasPhoto?styles.hotspot:styles.liveBed} ${selected===b.id?styles.selected:""}`}
     style={{left:`${area?area[0]/15.36:b.x}%`,top:`${area?area[1]/10.24:b.y}%`,width:`${area?area[2]/15.36:b.w}%`,height:`${area?area[3]/10.24:b.h}%`,borderRadius:"8px",
     ...(liveGarden && !initialLayout.some(original=>original.id===b.id&&original.color===b.color)?{borderColor:b.color}:{})}}>
     {liveGarden&&(id?<GardenArtworkCrop bed={id} className={styles.artworkCrop}/>:<GardenBedArt bed={b}/>)}
     <span className={styles.bedLabel}>{labelFor(b,space)||"Unnamed bed"}{cue&&<small id={`stage-${b.id}`} className={styles.stage}>{cue.label}{cue.detail&&<span>{cue.detail}</span>}</small>}</span>
   </button>;
 })}
 </div>
 <div className="bg-[var(--surface-alt)] px-4 py-3 text-xs text-[var(--muted)]">
   {editing?"Bed labels and geometry update as you edit.":draftLabels?"Draft labels show proposed crops. The art and active beds are unchanged.":"Illustration shows representative mature plants. Stages come from linked growing spaces; estimated harvests are not logged harvests."}
   {" · Approximate placement, not measured to scale"}
 </div>
 {year&&mapDate&&!editing&&<div className={`${progressionStyles.cards} ${styles.cards}`} aria-label="Bed stages">{beds.map(b=>{
  const space=linksForReplay.get(b.id),cue=draftLabels&&space?{label:draftLabels[space.id]??"Not in draft",detail:""}:mapCue(space,year,mapDate,frost);
  return <button type="button" key={b.id} onClick={()=>openBed(b)}><strong>{labelFor(b,space)}</strong><small>{cue.label}{cue.detail&&` · ${cue.detail}`}</small></button>;
 })}</div>}
 <details className={styles.original}>
   <summary>See original artwork</summary>
   <p>Reference only. This picture shows the original layout, not your saved edits.</p>
   <Image src="/Garden%20Artwork.webp" width={990} height={841} alt="Original overhead garden artwork before layout edits" sizes="(max-width: 1279px) 90vw, 55vw"/>
 </details>
 </div>
 <aside ref={panelRef} tabIndex={-1} className="layout-bed-panel bed-editorial-panel">
 {active ? <>
 <div className="bed-editorial-kicker"><span className="bed-editorial-dot" style={{background:active.color}}/> GARDEN BED <span className="bed-editorial-index">{String(beds.findIndex(b=>b.id===active.id)+1).padStart(2,"0")} / {String(beds.length).padStart(2,"0")}</span></div>
 <h3 className="bed-editorial-name">{active.name}</h3>
 <MapBedReplayPanel key={active.id} replay={!editing&&!draftLabels&&mapDate&&linksForReplay.get(active.id)&&renderReplay
    ?renderReplay(linksForReplay.get(active.id)!.id,{date:mapDate,art:artBed(active.id),layout:"original",item:active.id}):null}>
 <p className="bed-editorial-description">{active.notes || "Your garden story for this bed starts here. Add notes or connect a growing space to track its plants."}</p>
 <div className="bed-editorial-summary">
 <div><span>Plants recorded</span><strong>{linkedSpace&&!recordError?linkedPlants.reduce((sum,plant)=>sum+(Number(plant.quantity)||0),0):"—"}</strong></div>
 <div><span>Growing space</span><strong>{linkedSpace?"Connected":"Not linked"}</strong></div>
 </div>
 <div className="bed-editorial-section">
 <div className="bed-editorial-section-heading"><h4>Growing in this bed</h4>{linkedSpace&&<span className="bed-editorial-subtle">Live garden records</span>}</div>
 {recordError?<p role="alert" className="bed-editorial-empty">{recordError}</p>:linkedSpace&&linkedPlants.length>0?
 <div className="bed-editorial-plant-list">{linkedPlants.map(plant=><div key={plant.id} className="bed-editorial-plant"><div className="bed-editorial-plant-mark">✦</div><div className="min-w-0 flex-1"><strong>{plant.name}</strong>{plant.variety&&<span className="bed-editorial-subtle"> · {plant.variety}</span>}<p>{plant.quantity} plants · {plant.status}{plant.planted?` · Planted ${plant.planted}`:""}</p></div></div>)}</div>:
 <p className="bed-editorial-empty">{linkedSpace?"No plants have been added to this growing space yet.":"Connect a growing space to see the plants growing here."}</p>}
 {suggestedSpace&&<p className="bed-editorial-empty">Possible match: {suggestedSpace.name}. Confirm the correct growing space in Bed settings.</p>}
 {linkedSpace&&<button type="button" disabled={!!recordError} onClick={()=>onOpenSpace(linkedSpace.id)} className="bed-editorial-primary">Manage plants <span aria-hidden="true">↗</span></button>}
 </div>

 <details className="bed-editorial-settings" open={editing}>
 <summary>Bed settings <span aria-hidden="true">⌄</span></summary>
 <div className="bed-editorial-settings-body">
 <label className="block text-sm font-semibold">Linked growing space<select aria-label="Linked growing space" value={linkedSpace?.id??""} onChange={event=>update(beds.map(b=>b.id===active.id?{...b,spaceId:event.target.value||undefined}:b))} className="seasonal-input mt-2 w-full rounded-xl border p-3"><option value="">Choose a growing space</option>{spaces.filter(space=>space.id===linkedSpace?.id||![...linksForReplay.entries()].some(([bedId,spaceMatch])=>bedId!==active.id&&spaceMatch?.id===space.id)).map(space=><option key={space.id} value={space.id}>{space.name}</option>)}</select></label>
 {editing&&<div className="mt-4 space-y-3"><label className="block text-sm font-semibold">Bed name<input value={active.name} onChange={e=>change("name",e.target.value)} className="seasonal-input mt-1 w-full rounded-xl border p-2"/></label><label className="block text-sm font-semibold">Notes<textarea value={active.notes} onChange={e=>change("notes",e.target.value)} className="seasonal-input mt-1 w-full rounded-xl border p-2" rows={3}/></label><label className="flex items-center justify-between gap-3 text-sm font-semibold">Bed color<input type="color" value={active.color} onChange={event=>change("color",event.target.value)} className="h-11 w-14 rounded-lg border p-1"/></label><p className="text-xs seasonal-muted">Map coordinates and size (%)</p>{(["x","y","w","h"] as const).map(field=><label key={field} className="flex items-center justify-between gap-3 text-sm"><span>{field.toUpperCase()}</span><input type="number" min="1" max="99" value={active[field]} onChange={e=>change(field,String(Math.max(1,Math.min(99,Number(e.target.value)))))} className="seasonal-input w-20 rounded-lg border p-2"/></label>)}</div>}
 {!!active.plants?.length&&<details className="mt-4"><summary className="cursor-pointer text-sm">Earlier layout notes</summary>{active.plants.map(plant=><p key={plant.id} className="mt-2 text-xs">{plant.name} {plant.variety} {plant.quantity} {plant.notes}</p>)}</details>}
 </div></details>
 </MapBedReplayPanel>
 {notice&&<p role="status" className="seasonal-muted mt-3 text-xs">{notice}</p>}
 </> : <div className="bed-editorial-empty">Select a garden bed to see its plants and notes.</div>}
 </aside></div></section>}</div></div></div></>;
}
