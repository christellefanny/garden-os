"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import MapBedReplayPanel from "./MapBedReplayPanel";
import GardenProgression from "@/components/GardenProgression";
import progressionStyles from "./GardenProgression.module.css";
import {explicitSpace,mapCue,type GardenMonth,type ReplayOrigin} from "@/lib/garden-progression";
import LayoutPlantArt from "@/components/LayoutPlantArt";
import LayoutCoverPicker from "@/components/LayoutCoverPicker";
import { validLayoutCover } from "@/lib/layout-cover";
import { customPlantGroups, decorationAppearance, duplicateDecoration, duplicateLayoutItem, type CustomPlantGroup, designPlants, groundCovers, surfaceAppearance, gardenFootprint, plantStampStyle, instantiateLayout, layoutTemplates, rotateItem, resizeItem, containerPlantPosition, safeDecorations, type LayoutItem, type Layout, type Decoration } from "@/lib/layout-design";
import type {Bed} from "@/lib/garden-layout";
import { CompanionBedCheck } from "@/components/CompanionPlanting";
import Dialog from "@/components/ui/Dialog";
import { readDetails, type Space } from "@/lib/garden";
import { validAnalysisImage } from "@/lib/photo-layout";
import { containerArt, containerStyles, type ContainerStyleId } from "@/lib/container-art";

import { wallArt, wallStyles, type WallStyleId } from "@/lib/wall-art";

type Item = LayoutItem;
export type { Layout } from "@/lib/layout-design";
const kinds: Item["kind"][] = ["Bed", "Container", "Path", "Border", "Wall"];
const colors = {
  Bed: "#e7d9bc",
  Container: "#e8d7ba",
  Path: "#c2b69f",
  Border: "#667c60",
  Wall: "#b7ad97",
};
function safeColor(value: string | undefined, fallback: string): string {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}
function colorText(background: string): string {
  const channels=[1,3,5].map(index=>{const value=parseInt(background.slice(index,index+2),16)/255;return value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4;});
  const luminance=channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
  return luminance>0.179?"#000000":"#ffffff";
}
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export function loadCustomLayouts(key: string): Layout[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value)
      ? value.filter(
          (layout) =>
            typeof layout.id === "string" &&
            typeof layout.name === "string" &&
            Array.isArray(layout.items) &&
            layout.items.every(
              (item: Item) =>
                item &&
                typeof item.id === "string" &&
                typeof item.name === "string" &&
                kinds.includes(item.kind) &&
                [item.x, item.y, item.w, item.h].every(Number.isFinite) &&
                item.x >= 0 &&
                item.y >= 0 &&
                item.w >= 4 &&
                item.h >= 4 &&
                item.x + item.w <= 100 &&
                item.y + item.h <= 100,
            ),
        )
      : [];
  } catch {
    return [];
  }
}
export default function BlankGardenLayout({
  userId,
  gardenId,
  spaces,
  onOpenSpace,
  year,frost,mapDate,onMapDate,onReplay,renderReplay,rotationPanel,draftLabels,startInPreview=false,
  onBack,
  selectedLayoutId,
  onSelectLayout,
  onLayoutsChange,
  onRename,
  onCreateSpaces,
  initialItemId,
  initialTemplateId,
  onNewLayout,
}: {
  userId: string;
  gardenId: string;
  spaces: Space[];
  onOpenSpace: (id: string) => void;
  rotationPanel?:React.ReactNode;draftLabels?:Record<string,string>;startInPreview?:boolean;
  year?:number;frost?:string|null;mapDate?:GardenMonth;onMapDate?:(date:GardenMonth)=>void;onReplay?:(id:string,origin:ReplayOrigin)=>void;renderReplay?:(id:string,origin:ReplayOrigin)=>React.ReactNode;
  onBack: () => void;
  selectedLayoutId: string;
  onSelectLayout: (id:string) => void;
  onLayoutsChange: (layouts:Layout[]) => void;
  onRename:()=>void;
  initialItemId?:string;
  initialTemplateId?:string;
  onNewLayout?:()=>void;
  onCreateSpaces:(beds:Bed[])=>Promise<number|null>;
}) {
  const storageKey = `garden-os-custom-layouts-v1-${userId}-${gardenId}`;
  const [layouts, setLayouts] = useState<Layout[]>(() => loadCustomLayouts(storageKey));
  const layoutId = selectedLayoutId;

  const [editing,setEditing]=useState(!startInPreview);
  const [step,setStep]=useState(1);
  const [plantSearch,setPlantSearch]=useState("");
  const stepsRef=useRef<HTMLElement>(null);
  useEffect(()=>{if(!selectedLayoutId.startsWith("new"))stepsRef.current?.scrollIntoView({block:"start",behavior:"instant"});},[selectedLayoutId]);
  const stepHeading=useRef<HTMLHeadingElement>(null);
  const steps=["Garden", "Spaces", "Plants", "Details"];
  const stepTitles=["Make it your garden", "Arrange your spaces", "Bring your garden to life", "Add the finishing touches"];
  const stepHints=["Name your layout and choose its background. You can revisit any step.", "Add a bed or container, then drag it into place.", "Select a bed, container, or border, then choose your plants.", "Add paths, borders, walls, and ground cover. These details are optional."];
  function goToStep(next:number){setStep(next);setEditing(true);setHoveredAction(null);setShowItemActions(false);requestAnimationFrame(()=>{stepHeading.current?.focus({preventScroll:true});stepsRef.current?.scrollIntoView({block:"start",behavior:"instant"});});}

  const [importing,setImporting]=useState(false);
  const [selected, setSelected] = useState(()=>initialItemId||loadCustomLayouts(storageKey).find(l=>l.id===selectedLayoutId)?.items.find(i=>i.kind==="Bed")?.id||"");
  const [creating, setCreating] = useState(() => selectedLayoutId.startsWith("new") || loadCustomLayouts(storageKey).length === 0);
  const template = layoutTemplates.find(t=>t.id===initialTemplateId);
  const [newName, setNewName] = useState(template?.name ?? "My garden layout");
  const [coverImage,setCoverImage] = useState<string|undefined>();
  const [coverBusy,setCoverBusy] = useState(false);
  const [undo, setUndo] = useState<Layout[] | null>(null);
  const [undoAction,setUndoAction]=useState("removal");
  const [customName,setCustomName]=useState("");
  const [customGroup,setCustomGroup]=useState<CustomPlantGroup>("Flowers");
  const [plantGroup,setPlantGroup]=useState("Vegetables");
  const [selectedPlant,setSelectedPlant]=useState("");
  const [containerPicker,setContainerPicker]=useState(false);
  const [wallPicker,setWallPicker]=useState(false);
  const [showItemActions,setShowItemActions]=useState(false);
  const [hoveredAction,setHoveredAction]=useState<{itemId:string;plantId?:string}|null>(null);
  const hoverTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  // Scrolling a focused action into view can move another plant under a stationary mouse.
  const keyboardActions=useRef(false);
  function keepHover(){if(hoverTimer.current)clearTimeout(hoverTimer.current);}
  function leaveHover(){keepHover();hoverTimer.current=setTimeout(()=>setHoveredAction(null),180);}
  function showHover(event:PointerEvent,target:Item,plant?:Decoration){
    if(!editing||keyboardActions.current||event.pointerType!=="mouse"||event.buttons||gesture.current||plantGesture.current)return;
    event.stopPropagation();keepHover();setHoveredAction(current=>current?.itemId===target.id&&current.plantId===plant?.id?current:{itemId:target.id,plantId:plant?.id});
  }
  useEffect(()=>()=>{if(hoverTimer.current)clearTimeout(hoverTimer.current);},[]);
  useEffect(()=>{
    function dismiss(event:globalThis.PointerEvent){
      if(event.target instanceof Element&&!event.target.closest(".layout-canvas-item, .layout-on-canvas-actions")){setShowItemActions(false);setHoveredAction(null);}
    }
    function resumePointerActions(event:globalThis.PointerEvent){
      if(event.type==="pointerdown"||event.movementX||event.movementY)keyboardActions.current=false;
    }
    document.addEventListener("pointerdown",dismiss);
    document.addEventListener("pointerdown",resumePointerActions,true);
    document.addEventListener("pointermove",resumePointerActions,true);
    return ()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("pointerdown",resumePointerActions,true);document.removeEventListener("pointermove",resumePointerActions,true);};
  },[]);
  const plantGesture=useRef<{bedId:string;id:string;x:number;y:number;width:number;height:number;original:Decoration;latest:Decoration}|null>(null);
  const [message, setMessage] = useState("");
  const [deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState("");
  const canvas = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    id: string;
    kind: "move" | "resize";
    x: number;
    y: number;
    width: number;
    height: number;
    original: Item;
    latest: Item;
  } | null>(null);
  const layout = layouts.find((l) => l.id === layoutId);
  const photoSource = layout?.source?.method === "photo" ? layout.source : undefined;
  const footprint=layout?gardenFootprint(layout.items):null;
  const item = layout?.items.find((i) => i.id === selected);
  const selectedDecoration=item?safeDecorations(item.decorations).find(plant=>plant.id===selectedPlant):undefined;
  const actionItem=hoveredAction?layout?.items.find(i=>i.id===hoveredAction.itemId):showItemActions?item:undefined;
  const actionPlant=actionItem?safeDecorations(actionItem.decorations).find(plant=>plant.id===(hoveredAction?.plantId??(!hoveredAction?selectedPlant:""))):undefined;
  const actionX=actionItem?actionItem.x+(actionPlant?actionItem.w*(actionItem.kind==="Container"?25+actionPlant.x*.5:actionPlant.x)/100:0):0;
  const actionY=actionItem?actionItem.y+(actionPlant?actionItem.h*(actionItem.kind==="Container"?20+(actionPlant.y-50)*.1:actionPlant.y)/100:0):0;
  const gardenSpaces=spaces.filter(s=>s.garden_id===gardenId);
  const replaySpace=(target:Item)=>{
    const linked=explicitSpace(target,gardenSpaces);
    return linked&&layout?.items.filter(i=>explicitSpace(i,gardenSpaces)?.id===linked.id).length===1?linked:undefined;
  };
  const replayPanelRef=useRef<HTMLElement>(null);
  function focusReplayPanel(){if(window.matchMedia("(max-width:1100px)").matches)requestAnimationFrame(()=>replayPanelRef.current?.focus());}
  const replayLinked=item?replaySpace(item):undefined;
  const space = item ? gardenSpaces.find(s=>{if(item.spaceId)return s.id===item.spaceId;try{return JSON.parse(s.notes??"null")?.sourceLayoutId===item.id;}catch{return false;}}) : undefined;
  let plants: ReturnType<typeof readDetails>["plants"] = [],
    plantError = "";
  if (space) {
    try {
      plants = readDetails(space.notes).plants;
    } catch (error) {
      plantError =
        error instanceof Error ? error.message : "Could not read plants.";
    }
  }
  function persist(next: Layout[], keepUndo = false) {
    if(!keepUndo)setUndo(null);
    setLayouts(next);
    onLayoutsChange(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMessage("Layout saved. Check cloud synchronization in Settings.");
      return true;
    } catch {
      setMessage(
        "Could not save in this browser. Keep this page open; your latest changes are only available for this visit.",
      );
      return false;
    }
  }
  function deleteLayout(){
    if(!layout)return;
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey)??"[]");
      if(!Array.isArray(saved))throw new Error("Invalid saved layouts");
      const remaining=saved.filter(l=>!l||l.id!==layout.id);
      localStorage.setItem(storageKey,JSON.stringify(remaining));
      onLayoutsChange(loadCustomLayouts(storageKey));
      setDeleting(false);
      onBack();
    }catch{setDeleteError("Could not delete this layout in your browser. Please try again.");}
  }
  function replaceItem(next: Item) {
    if (!layout) return;
    persist(
      layouts.map((l) =>
        l.id === layoutId
          ? { ...l, items: l.items.map((i) => (i.id === next.id ? next : i)) }
          : l,
      ),
    );
  }
  function add(kind: Item["kind"], containerStyle?: ContainerStyleId, wallStyle?: WallStyleId) {
    if (!layout) return;
    if (kind === "Container" && !containerStyle) { setContainerPicker(true); return; }
    if (kind === "Wall" && !wallStyle) { setWallPicker(true); return; }
    const wall = wallStyle ? wallArt(wallStyle) : undefined;
    const vessel = containerStyle ? containerArt(containerStyle) : undefined;
    const next: Item = {
      id: crypto.randomUUID(),
      name: `${kind} ${layout.items.filter((i) => i.kind === kind).length + 1}`,
      kind,
      x: 10,
      y: 10,
      w: vessel?.w ?? (kind === "Wall" ? (wallStyle==="curved-block"?60:40) : kind === "Path" ? 55 : 20),
      h: vessel?.h ?? (kind === "Wall" ? (wallStyle==="curved-block"?16:wallStyle==="curved-stone"?20:12) : kind === "Path" ? 8 : 20),
      spaceId: "",
      ...(vessel ? {containerStyle:vessel.id,name:vessel.name} : {}),
      ...(wall ? {wallStyle:wall.id,name:wall.name} : {}),
    };
    persist(
      layouts.map((l) =>
        l.id === layoutId ? { ...l, items: [...l.items, next] } : l,
      ),
    );
    setSelected(next.id);
    setSelectedPlant("");
    setShowItemActions(true);
    setContainerPicker(false);
    setWallPicker(false);
  }
  function create() {
    if(coverBusy)return;
    const name = newName.trim();
    if (!name) {
      setMessage("Enter a layout name.");
      return;
    }
    const next = {...instantiateLayout(template,name), ...(validLayoutCover(coverImage) ? {coverImage} : {})};
    const saved=loadCustomLayouts(storageKey);
    try {
      const raw=JSON.parse(localStorage.getItem(storageKey)||"[]");
      if(!Array.isArray(raw)||raw.length!==saved.length)throw Error("An existing layout could not be read. Your saved designs have not been changed.");
      const serialized=JSON.stringify([...saved,next]);
      if(new TextEncoder().encode(serialized).length>1400000)throw Error("Your layouts are too large to sync together. Remove the cover picture or a layout you no longer need.");
      localStorage.setItem(storageKey,serialized);
    } catch(err){setMessage(err instanceof Error?err.message:"Could not save this layout. Please try again.");return;}
    persist([...saved, next]);
    onSelectLayout(next.id);
    setSelected(next.items.find(i=>i.kind==="Bed")?.id??"");
    setCreating(false);
    setEditing(true);
  }
  function focusItemActions(target:Item,plant?:Decoration){
    keyboardActions.current=true;keepHover();
    setSelected(target.id);setSelectedPlant(plant?.id??"");setHoveredAction(null);setShowItemActions(true);
    requestAnimationFrame(()=>canvas.current?.querySelector<HTMLButtonElement>(".layout-on-canvas-actions button")?.focus());
  }
  function start(
    event: PointerEvent<HTMLButtonElement>,
    target: Item,
    kind: "move" | "resize",
  ) {
    if (!editing || event.button !== 0 || !canvas.current) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.focus();
    setSelected(target.id);
    setSelectedPlant("");
    setHoveredAction(null);
    setShowItemActions(true);
    const bounds = canvas.current.getBoundingClientRect();
    gesture.current = {
      id: target.id,
      kind,
      x: event.clientX,
      y: event.clientY,
      width: bounds.width,
      height: bounds.height,
      original: { ...target },
      latest: { ...target },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g) return;
    const dx = ((event.clientX - g.x) / g.width) * 100,
      dy = ((event.clientY - g.y) / g.height) * 100;
    const next =
      g.kind === "move"
        ? {
            ...g.original,
            x: clamp(g.original.x + dx, 0, 100 - g.original.w),
            y: clamp(g.original.y + dy, 0, 100 - g.original.h),
          }
        : {
            ...g.original,
            w: clamp(g.original.w + dx, 4, 100 - g.original.x),
            h: clamp(g.original.h + dy, 4, 100 - g.original.y),
          };
    g.latest = next;
    setLayouts((current) =>
      current.map((l) =>
        l.id === layoutId
          ? { ...l, items: l.items.map((i) => (i.id === g.id ? next : i)) }
          : l,
      ),
    );
  }
  function finish(cancel = false) {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    if(cancel){setLayouts(current=>current.map(l=>l.id===layoutId?{...l,items:l.items.map(i=>i.id===g.id?g.original:i)}:l));return;}
    if(g.latest.x===g.original.x&&g.latest.y===g.original.y&&g.latest.w===g.original.w&&g.latest.h===g.original.h)return;
    replaceItem(g.latest);
  }
  function geometry(field: "x" | "y" | "w" | "h", value: number) {
    if (!item || !Number.isFinite(value)) return;
    const next = { ...item, [field]: value };
    next.w = clamp(next.w, 4, 100);
    next.h = clamp(next.h, 4, 100);
    next.x = clamp(next.x, 0, 100 - next.w);
    next.y = clamp(next.y, 0, 100 - next.h);
    replaceItem(next);
  }
  function removeItem(target:Item) {
    if(!editing)return;
    setUndo(layouts);setUndoAction("removal");setHoveredAction(null);
    const saved=persist(layouts.map(l=>l.id===layoutId?{...l,items:l.items.filter(i=>i.id!==target.id)}:l),true);
    setSelected("");setSelectedPlant("");
    if(saved)setMessage("Shape removed. Linked growing spaces and garden records are unchanged.");
  }
  function copyItem(target:Item){
    if(!editing||!layout)return;const copy=duplicateLayoutItem(target,layout.items);
    setUndo(layouts);setUndoAction("duplication");
    const saved=persist(layouts.map(l=>l.id===layoutId?{...l,items:[...l.items,copy]}:l),true);
    setSelected(copy.id);setSelectedPlant("");setHoveredAction(null);setShowItemActions(true);
    if(saved)setMessage(`${target.name} duplicated. The copy is a separate design, with no linked growing space.`);
  }
  function copyPlant(target:Item,plant:Decoration){
    if(!editing)return;const decorations=safeDecorations(target.decorations),copy=duplicateDecoration(plant,decorations);
    setUndo(layouts);setUndoAction("duplication");
    const saved=persist(layouts.map(l=>l.id===layoutId?{...l,items:l.items.map(i=>i.id===target.id?{...i,decorations:[...decorations,copy]}:i)}:l),true);
    setSelected(target.id);setSelectedPlant(copy.id);setHoveredAction(null);setShowItemActions(true);
    if(saved)setMessage(`${decorationAppearance(plant).name} duplicated in ${target.name}.`);
  }
  function addPlant(plantId:string,custom?:{customName:string;customGroup:CustomPlantGroup}){
    if(!editing||!item||item.kind==="Path"||item.kind==="Wall"){setMessage("Select a bed, container, or border before adding a plant.");return;}
    const decorations=safeDecorations(item.decorations),index=decorations.length;
    const plant={id:crypto.randomUUID(),plantId,...custom,...(item.kind==="Border"&&item.w>item.h*2?{x:20+(index%4)*20,y:50}:item.kind==="Border"&&item.h>item.w*2?{x:50,y:20+(index%4)*20}:{x:18+(index%3)*32,y:20+(Math.floor(index/3)%3)*30})};
    replaceItem({...item,decorations:[...decorations,plant]});
    setSelectedPlant(plant.id);setHoveredAction(null);setShowItemActions(true);
  }
  function removePlant(target:Item,plant:Decoration){
    if(!editing)return;setUndo(layouts);setUndoAction("removal");
    persist(layouts.map(l=>l.id===layoutId?{...l,items:l.items.map(i=>i.id===target.id?{...i,decorations:safeDecorations(i.decorations).filter(d=>d.id!==plant.id)}:i)}:l),true);
    setSelected(target.id);setSelectedPlant("");setHoveredAction(null);
  }
  function startPlant(event:PointerEvent<HTMLButtonElement>,bed:Item,plant:Decoration){
    if(!editing||event.button!==0||!canvas.current)return;event.preventDefault();event.stopPropagation();event.currentTarget.focus();setHoveredAction(null);setSelected(bed.id);setSelectedPlant(plant.id);setShowItemActions(true);
    const bounds=canvas.current.getBoundingClientRect();plantGesture.current={bedId:bed.id,id:plant.id,x:event.clientX,y:event.clientY,width:bounds.width*bed.w/100,height:bounds.height*bed.h/100,original:plant,latest:plant};event.currentTarget.setPointerCapture(event.pointerId);
  }
  function movePlant(event:PointerEvent<HTMLButtonElement>){const g=plantGesture.current;if(!g)return;const next={...g.original,x:clamp(g.original.x+(event.clientX-g.x)/g.width*100,12,88),y:clamp(g.original.y+(event.clientY-g.y)/g.height*100,12,88)};g.latest=next;setLayouts(current=>current.map(l=>l.id===layoutId?{...l,items:l.items.map(i=>i.id===g.bedId?{...i,decorations:safeDecorations(i.decorations).map(d=>d.id===g.id?next:d)}:i)}:l));}
  function finishPlant(cancel=false){
    const g=plantGesture.current;if(!g)return;plantGesture.current=null;
    if(cancel){setLayouts(current=>current.map(l=>l.id===layoutId?{...l,items:l.items.map(i=>i.id===g.bedId?{...i,decorations:safeDecorations(i.decorations).map(d=>d.id===g.id?g.original:d)}:i)}:l));return;}
    if(g.latest.x===g.original.x&&g.latest.y===g.original.y)return;
    const bed=layout?.items.find(i=>i.id===g.bedId);if(bed)replaceItem({...bed,decorations:safeDecorations(bed.decorations).map(d=>d.id===g.id?g.latest:d)});
  }
  return (
    <section className="mt-8 layout-editor">
      {wallPicker&&<Dialog title="Choose a garden wall" onClose={()=>setWallPicker(false)}><p className="seasonal-muted mb-4">Frame a garden corner or create a place to pause. Place containers on, around or beside your wall. These are visual planning pieces.</p><div className="container-picker-grid">{wallStyles.map(style=><button type="button" key={style.id} onClick={()=>add("Wall",undefined,style.id)} aria-label={`Add ${style.name}`}><Image src={style.src} alt="" width={320} height={140}/><strong>{style.name}</strong><span>{style.detail}</span></button>)}</div></Dialog>}
      {containerPicker&&<Dialog title="Choose a pot or planter" onClose={()=>setContainerPicker(false)}><p className="seasonal-muted mb-4">A little character for your garden. Choose a vessel, then add vegetables, herbs or flowers.</p><div className="container-picker-grid"><button type="button" onClick={()=>add("Bed")} aria-label="Add garden bed"><Image src="/container-art/garden-bed.webp" alt="" width={240} height={240}/><strong>Garden bed</strong><span>A customizable planting area in the ground or a raised bed</span></button>{containerStyles.map(style=><button type="button" key={style.id} onClick={()=>add("Container",style.id)} aria-label={`Add ${style.name}`}><Image src={style.src} alt="" width={240} height={240}/><strong>{style.name}</strong><span>{style.detail}</span></button>)}</div></Dialog>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow seasonal-muted">Your garden, your design</p>
          <h2 className="editorial-title seasonal-heading mt-2 text-4xl">
            {layout?.name ?? "New garden layout"}
          </h2>
          <p className="seasonal-muted mt-2">
            Make it yours. Place beds, containers, paths, and decorative plants.
          </p>
        </div>
        <div className="guided-layout-actions">
          <button type="button" onClick={onBack} className="seasonal-outline">My Layouts</button>
          {layout&&<button type="button" onClick={()=>setEditing(!editing)} className="seasonal-outline">{editing?"Preview layout":"Continue editing"}</button>}
          <details className="guided-layout-menu"><summary aria-label="Layout options">•••</summary><div>
            <button type="button" onClick={()=>{if(onNewLayout)onNewLayout();else{setNewName("My garden layout");setCreating(true);}}}>Create layout</button>
            {layout&&<><button type="button" onClick={onRename}>Rename layout</button><button type="button" onClick={()=>{setDeleteError("");setDeleting(true);}}>Delete layout</button></>}
          </div></details>
        </div>
      </div>
      {deleting&&layout&&<Dialog title="Delete this layout?" onClose={()=>setDeleting(false)}>
        <p className="leading-relaxed">Delete <strong>{layout.name}</strong>? This removes only the saved design. Your gardens, growing spaces, plants, and journal entries will stay.</p>
        {deleteError&&<p role="alert" className="mt-3 text-red-800">{deleteError}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={()=>setDeleting(false)} className="seasonal-outline min-h-11 rounded-xl border px-4 py-3">Keep layout</button>
          <button type="button" onClick={deleteLayout} className="min-h-11 rounded-xl bg-red-800 px-4 py-3 font-bold text-white">Delete layout</button>
        </div>
      </Dialog>}
      {creating && (
        <Dialog
          title={template ? `Customize ${template.name.toLowerCase()}` : "Create a blank layout"}
          onClose={() => { if(!coverBusy){setCreating(false);if(!layout)onBack();} }}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              create();
            }}
          >
            <label className="block text-sm font-bold">
              Layout name
              <input
                required
                maxLength={100}
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                className="seasonal-input mt-2 w-full rounded-xl border p-3"
              />
            </label>
            <LayoutCoverPicker value={coverImage} onChange={setCoverImage} onBusyChange={setCoverBusy}/>
            {message&&<p role="status" className="mt-3 text-sm">{message}</p>}
            <p className="seasonal-muted mt-3 text-sm">
              {template ? "Create your own editable copy. The inspiration stays unchanged." : "Start with an empty canvas and build your own arrangement."} Your plan stays on this device and syncs when an account is connected.
            </p>
            <button
              type="submit"
              disabled={coverBusy}
              className="seasonal-button mt-5 min-h-11 rounded-xl px-4 py-3 font-bold text-white"
            >
              {template ? "Create my editable copy" : "Create blank canvas"}
            </button>
          </form>
        </Dialog>
      )}
      {layout ? (
        <>
          <nav ref={stepsRef} className="guided-layout-steps" aria-label="Garden design steps">{steps.map((label,index)=><button type="button" key={label} aria-current={step===index?"step":undefined} onClick={()=>goToStep(index)}><span>{index+1}</span>{label}</button>)}</nav>
          <div className="guided-layout-heading"><p className="modern-eyebrow">Step {step+1} of 4</p><h3 ref={stepHeading} tabIndex={-1}>{editing?stepTitles[step]:"Your garden preview"}</h3><p>{editing?stepHints[step]:"Take a look around. Continue editing whenever you’re ready."}</p></div>
          <div className="guided-canvas-toolbar"><span>{editing?"Drag to move · Tap to edit":"Select a linked bed to open its replay"}</span></div>
          {!editing&&rotationPanel}
          {!editing&&!draftLabels&&year&&mapDate&&onMapDate&&<GardenProgression year={year} date={mapDate} onDate={onMapDate}/>}
          {!editing&&year&&mapDate&&<div className={progressionStyles.cards} aria-label="Bed stages">{layout.items.filter(target=>target.kind==="Bed"||target.kind==="Container").map(target=>{
            const linked=replaySpace(target),cue=mapCue(linked,year,mapDate,frost);
            return linked&&(onReplay||renderReplay)?<button type="button" key={target.id} onClick={()=>{if(renderReplay){setSelected(target.id);focusReplayPanel();}else onReplay?.(linked.id,{date:mapDate,layout:layout.id});}}><strong>{target.name}</strong><small>{draftLabels?.[linked.id]??(cue.label+(cue.detail?` · ${cue.detail}`:""))}</small></button>:<div key={target.id}><strong>{target.name}</strong><small>{cue.label}</small></div>;
          })}</div>}
          <div className="guided-layout-workspace">
            <div
              ref={canvas}
              onPointerDown={event=>{if(event.target===event.currentTarget){setSelected("");setSelectedPlant("");setHoveredAction(null);setShowItemActions(false);}}}
              onKeyDown={event=>{if(event.key==="Escape"){setSelected("");setSelectedPlant("");setHoveredAction(null);setShowItemActions(false);}}}
              onPointerLeave={()=>{keepHover();setHoveredAction(null);}}
              aria-label="Garden layout canvas"
              className="layout-design-canvas relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#f4f1e7]"
              style={{
                ...(photoSource?.aspectRatio&&Number.isFinite(photoSource.aspectRatio)&&photoSource.aspectRatio>=.25&&photoSource.aspectRatio<=4?{aspectRatio:photoSource.aspectRatio}:{}),
                backgroundColor: safeColor(layout.color,"#f4f1e7"),
              }}
            >
              {footprint&&groundCovers.some(c=>c.id===layout.groundCover)&&<div className="layout-ground-area" data-ground-cover={layout.groundCover} aria-hidden="true" style={{...footprint,...surfaceAppearance(layout.groundCover)}}/>}
              {!layout.items.length && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center">
                  <p className="layout-empty-hint max-w-xs">
                    Your blank canvas is ready. Add a bed or container to start
                    planning.
                  </p>
                </div>
              )}
              {layout.items.map((target) => (
                <div
                  key={target.id}
                  className={`layout-canvas-item absolute ${selected === target.id ? "z-10" : ""}`}
                  data-selected={selected === target.id && showItemActions}
                  onPointerOver={event=>showHover(event,target)}
                  onPointerMove={event=>{if(event.movementX||event.movementY)showHover(event,target);}}
                  onPointerLeave={leaveHover}
                  style={{
                    zIndex: selected===target.id ? 10 : target.kind==="Path" ? 0 : target.kind==="Wall" ? 1 : 2,
                    left: `${target.x}%`,
                    top: `${target.y}%`,
                    width: `${target.w}%`,
                    height: `${target.h}%`,
                  }}
                >
                  <button
                    type="button"
                    aria-label={!editing&&replaySpace(target)&&onReplay?`Bed Replay for ${target.name}`:`Select ${target.name}`}
                    onClick={() => {const linked=replaySpace(target);if(!editing&&linked&&mapDate&&onReplay&&!renderReplay){onReplay(linked.id,{date:mapDate,layout:layout.id});return;}setSelected(target.id);setSelectedPlant("");setHoveredAction(null);setShowItemActions(true);if(!editing&&linked&&renderReplay)focusReplayPanel();}}
                    onFocus={()=>{setSelected(target.id);setSelectedPlant("");setHoveredAction(null);setShowItemActions(true);}}
                    onPointerDown={(event) => start(event, target, "move")}
                    onPointerMove={move}
                    onPointerUp={() => finish()}
                    onPointerCancel={() => finish(true)}
                    onKeyDown={(event) => {
                      if(!editing)return;
                      if(event.key==="Enter"){event.preventDefault();focusItemActions(target);return;}
                      if(event.key==="Delete"||event.key==="Backspace"){event.preventDefault();removeItem(target);return;}
                      const delta = event.shiftKey ? 5 : 1;
                      const changes: Record<string, [number, number]> = {
                        ArrowLeft: [-delta, 0],
                        ArrowRight: [delta, 0],
                        ArrowUp: [0, -delta],
                        ArrowDown: [0, delta],
                      };
                      const direction = changes[event.key];
                      if (direction) {
                        event.preventDefault();
                        setSelected(target.id);
                        replaceItem({
                          ...target,
                          x: clamp(target.x + direction[0], 0, 100 - target.w),
                          y: clamp(target.y + direction[1], 0, 100 - target.h),
                        });
                      }
                    }}
                    data-illustrated={(target.kind==="Container"||target.kind==="Wall")?"true":undefined}
                    className={`layout-object-shape layout-object-${target.kind.toLowerCase()} h-full w-full touch-none overflow-hidden border-2 p-1 text-center text-xs font-bold shadow-sm focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${selected === target.id ? "border-[var(--atelier-deep)] ring-2 ring-[var(--atelier-deep)]" : "border-white/70"}`}
                    style={{
                      backgroundColor: safeColor(target.color,colors[target.kind]),
                      ...surfaceAppearance(target.kind === "Path" ? target.groundCover : undefined),
                      color: colorText(safeColor(target.color,colors[target.kind])),
                      borderRadius:
                        target.kind === "Container" ? "50%" : "10px",
                      ...((target.kind==="Container"||target.kind==="Wall")?{background:"transparent",borderRadius:0,borderColor:"transparent",boxShadow:"none",overflow:"visible"}:{}),
                    }}
                  >
                    {target.kind==="Wall"&&<span className="layout-wall-art" style={{position:"absolute",left:"50%",top:"50%",width:(target.wallRotation??0)%180!==0?`${target.h/target.w*100}%`:"100%",height:(target.wallRotation??0)%180!==0?`${target.w/target.h*100}%`:"100%",transform:`translate(-50%,-50%) rotate(${[0,90,180,270].includes(target.wallRotation??0)?target.wallRotation??0:0}deg)`,pointerEvents:"none"}}><Image src={wallArt(target.wallStyle).src} alt="" fill sizes="400px" style={{objectFit:"fill"}} draggable={false}/></span>}
                    {target.kind==="Container"&&<span className="layout-container-art" style={{position:"absolute",left:"50%",top:"50%",width:(target.containerRotation??0)%180!==0?`${target.h/target.w/(photoSource?.aspectRatio??1)*100}%`:"100%",height:(target.containerRotation??0)%180!==0?`${target.w/target.h*(photoSource?.aspectRatio??1)*100}%`:"100%",transform:`translate(-50%,-50%) rotate(${[0,90,180,270].includes(target.containerRotation??0)?target.containerRotation??0:0}deg)`,pointerEvents:"none"}}><Image className="layout-container-illustration" src={containerArt(target.containerStyle).src} alt="" fill sizes="(max-width:700px) 130px, 240px" draggable={false}/></span>}
                  </button>
                  <span aria-hidden="true" className="layout-object-label" style={{top:target.y<8?"100%":0,transform:target.y<8?"translateY(5px)":"translateY(calc(-100% - 5px))",left:target.x>65?"auto":0,right:target.x>65?0:"auto"}}>{target.name}</span>
                  {safeDecorations(target.decorations).map(plant=>{
                    const art=decorationAppearance(plant);
                    return <button type="button" key={plant.id} aria-label={`Move ${art.name} illustration in ${target.name}`} aria-pressed={selectedPlant===plant.id}
                      onClick={()=>{setSelected(target.id);setSelectedPlant(plant.id);setHoveredAction(null);setShowItemActions(true);}}
                      onFocus={()=>{setSelected(target.id);setSelectedPlant(plant.id);setHoveredAction(null);setShowItemActions(true);}}
                      onPointerOver={event=>showHover(event,target,plant)} onPointerLeave={leaveHover}
                      onPointerDown={e=>startPlant(e,target,plant)} onPointerMove={event=>{if(event.movementX||event.movementY)showHover(event,target,plant);movePlant(event);}} onPointerUp={()=>finishPlant()} onPointerCancel={()=>finishPlant(true)}
                      onKeyDown={event=>{
                        if(!editing)return;
                        if(event.key==="Enter"){event.preventDefault();focusItemActions(target,plant);return;}
                        const d={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[event.key];
                        if(d){event.preventDefault();replaceItem({...target,decorations:safeDecorations(target.decorations).map(p=>p.id===plant.id?{...p,x:clamp(p.x+d[0],12,88),y:clamp(p.y+d[1],12,88)}:p)});}
                        if(event.key==="Delete"||event.key==="Backspace"){event.preventDefault();removePlant(target,plant);}
                      }} className={`layout-plant-stamp${art.group==="Flowers"?" layout-plant-flower":""}${!art.src?" layout-custom-plant-stamp":""}`}
                      style={{...plantStampStyle(target,plant),...(target.kind==="Container"?containerPlantPosition(target,plant):{})}}>
                      {art.src?<LayoutPlantArt plant={art}/>:<><svg aria-hidden="true" viewBox="0 0 40 40"><path d="M20 33V18M20 25C8 25 7 16 7 12c8 0 13 4 13 13ZM20 20C20 9 26 6 34 6c0 8-4 14-14 14Z" fill="#adc292" stroke="#496c42" strokeWidth="2" strokeLinejoin="round"/></svg><span>{art.name}</span></>}
                    </button>;
                  })}
                  {editing && selected === target.id && (
                    <button
                      type="button"
                      aria-label={`Resize ${target.name}`}
                      onPointerDown={(event) => start(event, target, "resize")}
                      onPointerMove={move}
                      onPointerUp={() => finish()}
                      onPointerCancel={() => finish(true)}
                      className="absolute -bottom-1 -right-1 flex h-8 w-8 touch-none cursor-se-resize items-center justify-center rounded-full border-2 border-white bg-[#665335] text-white shadow"
                    >
                      ↘
                    </button>
                  )}
                </div>
              ))}
              {editing&&actionItem&&<div className="layout-on-canvas-actions" role="group" aria-label={`Actions for ${actionPlant?decorationAppearance(actionPlant).name:actionItem.name}`}
                onPointerEnter={keepHover} onPointerLeave={leaveHover}
                style={{left:`max(4px, min(${actionX}%, calc(100% - 282px)))`,top:`${clamp(actionY<18?actionY+(actionPlant?8:actionItem.h):actionY,18,80)}%`,transform:actionY<18?"translateY(4px)":"translateY(calc(-100% - 4px))"}}>
                {actionPlant?<><button type="button" aria-label={`Duplicate ${decorationAppearance(actionPlant).name} plant`} onClick={()=>copyPlant(actionItem,actionPlant)}>Duplicate</button><button type="button" onClick={()=>removePlant(actionItem,actionPlant)}>Delete plant</button></>:<><button type="button" aria-label={`Rotate ${actionItem.name} 90 degrees`} onClick={()=>replaceItem(rotateItem(actionItem,canvas.current?canvas.current.clientWidth/canvas.current.clientHeight:1))}>↻ Rotate 90°</button><button type="button" aria-label={`Duplicate ${actionItem.name}`} onClick={()=>copyItem(actionItem)}>Duplicate</button><button type="button" aria-label={`Delete ${actionItem.name}`} onClick={()=>removeItem(actionItem)}>Delete</button></>}
              </div>}
            </div>
            <div className="guided-layout-controls">
              {!editing&&item&&<aside ref={replayPanelRef} tabIndex={-1} className="layout-bed-panel bed-editorial-panel">
                <p className="bed-editorial-kicker">GARDEN BED</p><h3 className="bed-editorial-name">{item.name}</h3>
                <MapBedReplayPanel key={item.id} replay={!draftLabels&&replayLinked&&mapDate ? renderReplay?.(replayLinked.id,{date:mapDate,layout:layout.id,item:item.id}):null}>
                  {replayLinked?<>
                    <p className="bed-editorial-description">Connected · {plants.length} {plants.length===1?"plant record":"plant records"}</p>
                    <button type="button" className="bed-editorial-primary" disabled={!!plantError} onClick={()=>onOpenSpace(replayLinked.id)}>Manage plants</button>
                  </>:<p className="bed-editorial-empty">Connect a growing space in the layout editor to see its plants here.</p>}
                </MapBedReplayPanel>
              </aside>}
              {editing&&<>          <section className="guided-layout-tool-panel" aria-label="Current step tools">
            {step===0&&<label className="guided-layout-name">Layout name<input key={layout.id} maxLength={100} defaultValue={layout.name} onBlur={event=>{const name=event.target.value.trim();if(name)persist(layouts.map(l=>l.id===layoutId?{...l,name}:l));else event.target.value=layout.name;}}/></label>}
            {step===0&&
            <label className="flex items-center gap-2 text-sm font-bold">
              Garden color
              <input type="color" value={safeColor(layout.color,"#f4f1e7")} onChange={event=>persist(layouts.map(l=>l.id===layoutId?{...l,color:event.target.value}:l))} className="h-11 w-14 cursor-pointer rounded-lg border border-[var(--border)] p-1" />
            </label>
            }
            {step===1&&<button type="button" onClick={()=>setContainerPicker(true)} className="seasonal-outline min-h-11 rounded-xl border px-3 py-2 text-sm font-bold"><Image src="/container-art/wood.webp" alt="" width={130} height={90} className="guided-space-art"/>Add Bed or Container<small>Beds, pots and planters</small></button>}
            {kinds.filter(kind=>step===3&&kind!=="Bed"&&kind!=="Container").map((kind) => (
              <button
                type="button"
                key={kind}
                aria-label={`Add ${kind.toLowerCase()}`}
                disabled={!editing}
                onClick={() => add(kind)}
                className="seasonal-outline min-h-11 rounded-xl border px-3 py-2 text-sm font-bold"
              >
                {(kind==="Bed"||kind==="Container")?<Image src={kind==="Bed"?"/container-art/wood.webp":"/container-art/terracotta.webp"} alt="" width={130} height={90} className="guided-space-art"/>:<span className="guided-tool-symbol" aria-hidden="true">{kind==="Path"?"⌁":kind==="Border"?"▰":"▥"}</span>}
                Add {kind.toLowerCase()}
                <small>{kind==="Bed"?"A space for planting":kind==="Container"?"Pots and planters":kind==="Path"?"Room to walk":kind==="Border"?"Frame your garden":"Structure and seating"}</small>
              </button>
            ))}
          </section>
          {step===3&&<section className="layout-ground-picker" aria-label="Garden ground cover"><div><h3>Ground between the beds</h3><p>Cover stays inside the garden area defined by your beds and borders. Paths can have their own finish.</p></div><div className="layout-ground-options"><button type="button" aria-pressed={!groundCovers.some(c=>c.id===layout.groundCover)} disabled={!editing} onClick={()=>persist(layouts.map(l=>l.id===layoutId?{...l,groundCover:undefined}:l))}><span className="layout-ground-swatch layout-ground-plain"/>Plain ground</button>{groundCovers.map(cover=><button type="button" key={cover.id} aria-pressed={layout.groundCover===cover.id} disabled={!editing} onClick={()=>persist(layouts.map(l=>l.id===layoutId?{...l,groundCover:cover.id}:l))}><span className="layout-ground-swatch" style={{backgroundImage:`url("${cover.src}")`}}/>{cover.name}</button>)}</div></section>}
          {undo&&<div className="layout-undo" role="status">{undoAction==="duplication"?"Item duplicated.":"Item removed."} <button type="button" onClick={()=>{persist(undo);setSelected("");setSelectedPlant("");setHoveredAction(null);setShowItemActions(false);}}>Undo {undoAction}</button></div>}
          {step===2&&<details open className="layout-plant-drawer"><summary>Add vegetables &amp; flowers <span>{designPlants.filter(p=>p.group==="Vegetables").length} vegetables · {designPlants.filter(p=>p.group==="Flowers").length} flowers &amp; foliage · Custom plants</span></summary><section className="layout-plant-library" aria-labelledby="layout-library-title"><div><h3 id="layout-library-title">A little life for your plan</h3><p>Decorative illustrations only — no plant records, quantities, or capacity calculations. Select a bed, container, or border, then add a plant.</p></div><div className="layout-library-tabs">{["Vegetables","Flowers"].map(group=><button type="button" key={group} aria-pressed={plantGroup===group} onClick={()=>setPlantGroup(group)}>{group==="Flowers"?"Flowers & foliage":group} · {designPlants.filter(p=>p.group===group).length}</button>)}</div><label className="layout-plant-search">Find a plant<input type="search" value={plantSearch} onChange={event=>setPlantSearch(event.target.value)} placeholder="Search vegetables and flowers" /></label><div className="layout-plant-options">{designPlants.filter(p=>(plantSearch.trim()?true:p.group===plantGroup)&&p.name.toLowerCase().includes(plantSearch.trim().toLowerCase())).map(p=><button type="button" key={p.id} disabled={!editing||!item||item.kind==="Path"||item.kind==="Wall"} aria-label={`Add decorative ${p.name}`} onClick={()=>addPlant(p.id)}><LayoutPlantArt plant={p} size={66}/><span>{p.name}</span></button>)}</div>
            <form className="layout-custom-plant" onSubmit={event=>{
              event.preventDefault();const name=customName.trim();if(!name){setMessage("Enter a plant name.");return;}
              if(!editing||!item||item.kind==="Path"||item.kind==="Wall")return;
              addPlant("custom",{customName:name,customGroup});setCustomName("");
            }}>
              <div><h4>Can’t find your plant?</h4><p>Add a named marker for any vegetable, flower, herb, or other plant.</p></div>
              <label>Custom plant name<input required maxLength={80} value={customName} onChange={event=>setCustomName(event.target.value)} placeholder="e.g. Lemon verbena" /></label>
              <label>Plant type<select aria-label="Plant type" value={customGroup} onChange={event=>setCustomGroup(event.target.value as CustomPlantGroup)}>{customPlantGroups.map(group=><option key={group}>{group}</option>)}</select></label>
              <button type="submit" disabled={!editing||!item||item.kind==="Path"||item.kind==="Wall"}>Add custom plant</button>
            </form>
          </section></details>}
</>}
              {editing&&item&&<section className="layout-transform-controls" aria-label={`Size and rotation for ${item.name}`}><strong>{item.name}</strong><div><button type="button" onClick={()=>replaceItem(rotateItem(item,canvas.current?canvas.current.clientWidth/canvas.current.clientHeight:1))} aria-label={`Turn ${item.name} clockwise`}><span aria-hidden="true">↻</span> Rotate 90°</button><button type="button" onClick={()=>replaceItem(resizeItem(item,1/1.15))} aria-label={`Make ${item.name} smaller`}>− Smaller</button><button type="button" onClick={()=>replaceItem(resizeItem(item,1.15))} aria-label={`Make ${item.name} larger`}>+ Larger</button></div><p>Rotate to turn. Use Smaller / Larger or drag the corner arrow to resize.</p></section>}
              {editing&&<details className="guided-layout-customize"><summary>Customize {item?item.name:"beds & shapes"}</summary>
                        <label className="layout-selection-picker">Selected shape<select aria-label="Select garden shape" value={selected} onChange={e=>{setSelected(e.target.value);setSelectedPlant("");setShowItemActions(Boolean(e.target.value));}}><option value="">Choose a shape</option>{layout.items.map(i=><option key={i.id} value={i.id}>{i.name} · {i.kind}</option>)}</select><span>Use this to reach overlapping shapes.</span></label>

            <aside className="seasonal-card min-w-0 rounded-2xl border p-5">
              <h3 className="seasonal-heading text-xl font-bold">
                Item details
              </h3>
              {item ? (
                <div className="mt-4 space-y-4">
                  <label className="block text-sm font-bold">
                    Item name
                    <input
                      maxLength={100}
                      value={item.name}
                      onChange={(event) =>
                        replaceItem({ ...item, name: event.target.value })
                      }
                      className="seasonal-input mt-1 w-full rounded-xl border p-2"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 text-sm font-bold">
                    {item.kind} color
                    <input type="color" value={safeColor(item.color,colors[item.kind])} onChange={event=>replaceItem({...item,color:event.target.value})} className="h-11 w-14 cursor-pointer rounded-lg border border-[var(--border)] p-1" />
                  </label>
                  {item.kind==="Path"&&<fieldset className="layout-path-cover"><legend>Path ground cover</legend><div className="layout-ground-options"><button type="button" disabled={!editing} aria-pressed={!groundCovers.some(c=>c.id===item.groundCover)} onClick={()=>replaceItem({...item,groundCover:undefined})}>Plain path</button>{groundCovers.map(cover=><button type="button" key={cover.id} disabled={!editing} aria-pressed={item.groundCover===cover.id} onClick={()=>replaceItem({...item,groundCover:cover.id})}><span className="layout-ground-swatch" style={{backgroundImage:`url("${cover.src}")`}}/>{cover.name}</button>)}</div></fieldset>}
                  <p className="seasonal-muted text-sm">{item.kind}</p>
                  {item.kind==="Wall"&&<fieldset className="container-style-options"><legend>Wall finish</legend><p>Arrange containers on or near the wall. Add separate segments for corners and leave an opening for access.</p><div>{wallStyles.map(style=><button type="button" key={style.id} disabled={!editing} aria-label={`Use ${style.name}`} aria-pressed={wallArt(item.wallStyle).id===style.id} onClick={()=>replaceItem({...item,wallStyle:style.id})}><Image src={style.src} alt="" width={160} height={70}/><span>{style.name}</span></button>)}</div></fieldset>}
                  {item.kind==="Container"&&<fieldset className="container-style-options"><legend>Planter style</legend><p>Choose the vessel, then add vegetable or flower illustrations.</p><div>{containerStyles.map(style=><button type="button" key={style.id} disabled={!editing} aria-label={`Use ${style.name}`} aria-pressed={containerArt(item.containerStyle).id===style.id} onClick={()=>replaceItem({...item,containerStyle:style.id})}><Image src={style.src} alt="" width={100} height={100}/><span>{style.name}</span></button>)}</div></fieldset>}
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        ["x", "Left (%)"],
                        ["y", "Top (%)"],
                        ["w", "Width (%)"],
                        ["h", "Height (%)"],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="block text-sm font-bold">
                        {label}
                        <input
                          disabled={!editing}
                          type="number"
                          min={field === "w" || field === "h" ? 4 : 0}
                          max={100}
                          step="1"
                          value={Math.round(item[field] * 10) / 10}
                          onChange={(event) =>
                            geometry(field, event.currentTarget.valueAsNumber)
                          }
                          className="seasonal-input mt-1 w-full rounded-xl border p-2"
                        />
                      </label>
                    ))}
                  </div>
                  {(item.kind === "Bed" || item.kind === "Container") && (
                    <>
                      <label className="block text-sm font-bold">
                        Linked growing space
                        <select
                          aria-label="Linked growing space"
                          disabled={!editing}
                          value={item.spaceId || space?.id || ""}
                          onChange={(event) =>
                            replaceItem({
                              ...item,
                              spaceId: event.target.value,
                            })
                          }
                          className="seasonal-input mt-1 w-full rounded-xl border p-2"
                        >
                          <option value="">Choose a growing space</option>
                          {gardenSpaces.map((s) => (
                            <option key={s.id} value={s.id} disabled={layout.items.some(other=>other.id!==item.id&&other.spaceId===s.id)}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      {space ? (
                        <>
                          <p className="seasonal-muted text-sm">
                            Plants from {space.name}
                          </p>
                          {!plantError && <CompanionBedCheck plants={plants} />}
                          {plantError ? (
                            <p role="alert">{plantError}</p>
                          ) : plants.length ? (
                            <ul className="space-y-2">
                              {plants.map((p) => (
                                <li
                                  key={p.id}
                                  className="rounded-xl border border-[var(--border)] p-3 text-sm"
                                >
                                  <strong>{p.name}</strong>
                                  {p.variety && <span> · {p.variety}</span>}
                                  <p className="seasonal-muted mt-1">
                                    {p.quantity} plants · {p.status}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="seasonal-muted text-sm">
                              No plants recorded yet.
                            </p>
                          )}
                          <button
                            type="button"
                            disabled={!!plantError}
                            onClick={() => onOpenSpace(space.id)}
                            className="seasonal-outline min-h-11 rounded-xl border px-3 py-2 font-bold"
                          >
                            Manage plants
                          </button>
                        </>
                      ) : (
                        <p className="seasonal-muted text-sm">
                          Link a space to show its plant details here.
                        </p>
                      )}
                    </>
                  )}
                  {safeDecorations(item.decorations).length>0&&<section className="layout-plant-details" aria-label="Plants in this shape">
                    <label>Selected plant<select aria-label="Select plant in shape" value={selectedPlant} onChange={event=>{setSelectedPlant(event.target.value);setHoveredAction(null);setShowItemActions(true);}}><option value="">Choose a plant</option>{safeDecorations(item.decorations).map((plant,index)=><option key={plant.id} value={plant.id}>{decorationAppearance(plant).name} · {index+1}</option>)}</select></label>
                    {selectedDecoration&&<>
                      {selectedDecoration.plantId==="custom"&&<label>Custom plant name<input key={`${selectedDecoration.id}:${selectedDecoration.customName}`} disabled={!editing} maxLength={80} defaultValue={selectedDecoration.customName??""} onBlur={event=>{const name=event.target.value.trim();if(name)replaceItem({...item,decorations:safeDecorations(item.decorations).map(plant=>plant.id===selectedDecoration.id?{...plant,customName:name}:plant)});else event.target.value=selectedDecoration.customName??"";}} /></label>}
                      <div className="layout-detail-actions"><button type="button" disabled={!editing} onClick={()=>copyPlant(item,selectedDecoration)}>Duplicate plant</button><button type="button" disabled={!editing} onClick={()=>removePlant(item,selectedDecoration)}>Delete plant</button></div>
                    </>}
                  </section>}
                  <div className="layout-detail-actions"><button type="button" disabled={!editing} onClick={()=>copyItem(item)}>Duplicate item</button><button type="button" disabled={!editing} onClick={()=>removeItem(item)}>Remove item</button></div>
                </div>
              ) : (
                <p className="seasonal-muted mt-4 text-sm">
                  Select an item to name, resize, or link it.
                </p>
              )}
            </aside></details>}
            {step===3&&<section className="guided-layout-link"><h4>Ready to grow?</h4><p>Your design saves in this browser as you work. Linking creates growing-space records separately; decorative plants remain illustrations.</p>          <button type="button" disabled={importing || gardenId === "planning"} title={gardenId === "planning" ? "Create a garden in My Gardens before linking growing spaces." : undefined} onClick={async()=>{setImporting(true);try{const beds:Bed[]=layout.items.filter(item=>item.kind==="Bed"||item.kind==="Container").map(item=>({...item,emoji:"",color:safeColor(item.color,colors[item.kind]),notes:"",spaceType:item.kind==="Container"?"Container":"Raised Bed"}));const count=await onCreateSpaces(beds);setMessage(count===null?"Could not save growing spaces. Try again.":count===0?"No new growing spaces to add. Existing matches were kept.":`${count} growing spaces created.`);}finally{setImporting(false);}}} className="seasonal-button min-h-11 rounded-xl px-4 py-3 font-bold text-white disabled:opacity-50">{importing?"Saving…":"Create growing spaces"}</button></section>}
            </div>
          </div>
          <div className="guided-layout-footer"><button type="button" className="seasonal-outline" onClick={()=>step===0?onBack():goToStep(step-1)}>{step===0?"My Layouts":"Back"}</button><button type="button" className="seasonal-button" onClick={()=>step<3?goToStep(step+1):setEditing(!editing)}>{step<3?`Next: ${["arrange spaces","add plants","finishing touches"][step]} →`:editing?"Preview my layout":"Continue editing"}</button></div>
          <details className="guided-layout-help"><summary>Tips & keyboard controls</summary><p>Drag an item to move it or its corner to resize. Use the position and size fields or arrow keys for precision. Focus an item and press Enter for its actions, or Escape to deselect. Plant illustrations can move within their bed. This is a planning map, not measured to scale.</p></details>
          {photoSource&&<details className="photo-saved-reference"><summary>Photo &amp; garden notes · approximate map</summary><p>Reviewed from a photo. Check real measurements and walking space before building or planting.</p>{photoSource.image&&validAnalysisImage(photoSource.image)&&<Image src={photoSource.image} width={600} height={400} unoptimized alt="Original photo reference for this garden layout"/>}{photoSource.widthFeet&&<p>Width reference: {photoSource.widthFeet} ft</p>}{photoSource.depthFeet&&<p>Depth reference: {photoSource.depthFeet} ft</p>}{photoSource.notes&&<p className="whitespace-pre-wrap">{photoSource.notes}</p>}</details>}

        </>
      ) : (
        <p className="seasonal-muted mt-6">
          Create a layout to start with an empty canvas.
        </p>
      )}
      {message && (
        <p role="status" className="seasonal-muted mt-4 text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
