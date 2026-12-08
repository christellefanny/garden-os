"use client";

import { useEffect, useId, useMemo, useState } from "react";
import InteriorHeader from "@/components/InteriorHeader";
import LayoutPlantArt from "@/components/LayoutPlantArt";
import { loadCustomLayouts } from "@/components/BlankGardenLayout";
import { bedReplayAt, replayMonths, replaySeedlingArt } from "@/lib/bed-replay";
import { initialLayout, nineBedLayout } from "@/lib/garden-layout";
import { spaceSize, type Garden, type Space, type SpaceDetails } from "@/lib/garden";
import styles from "./GardenReplay.module.css";

type ListedSpace = { space: Space; details: SpaceDetails | null };
type Position = { id: string; name: string; spaceId?: string; x: number; y: number; w: number; h: number };

function getPlans(userId: string, gardenId: string) {
  try {
    const suffix = `${userId}-${gardenId}`;
    const custom = loadCustomLayouts(`garden-os-custom-layouts-v1-${suffix}`);
    const legacy = localStorage.getItem(`garden-os-layout-2027-${suffix}`);
    const plans: {id:string;name:string;positions:Position[]}[] = custom.map(layout => ({
      id: layout.id, name: layout.name, positions: layout.items.filter(item => item.kind === "Bed" || item.kind === "Container"),
    }));
    if (legacy !== null) plans.push({id:"original",name:"Saved nine-bed plan",positions:nineBedLayout(JSON.parse(legacy)).filter(validPosition)});
    const selected = localStorage.getItem(`garden-os-layout-selection-${suffix}`);
    return { plans, selected };
  } catch { return {plans:[],selected:null}; }
}

function validPosition(position: Position) {
  const { x, y, w, h } = position;
  return [x,y,w,h].every(Number.isFinite) && x >= 0 && y >= 0 && w >= 4 && h >= 4 && x+w <= 100 && y+h <= 100;
}

export default function GardenReplay({ garden, spaces, userId, month, frost, onMonth, onOpenBed, onBack, focusPage }: {
  garden: Garden;
  spaces: ListedSpace[];
  userId: string;
  month: number;
  frost?: string | null;
  onMonth: (month:number) => void;
  onOpenBed: (id:string) => void;
  onBack: () => void;
  focusPage?: (section:HTMLElement|null) => void;
}) {
  const slider = useId();
  const [saved,setSaved] = useState(() => getPlans(userId, garden.id));
  useEffect(() => {
    const reload = () => setSaved(getPlans(userId, garden.id));
    window.addEventListener("garden-os-data-change",reload);
    window.addEventListener("storage",reload);
    return () => {
      window.removeEventListener("garden-os-data-change",reload);
      window.removeEventListener("storage",reload);
    };
  },[userId,garden.id]);
  const plans = useMemo(() => {
    const source = new Map(spaces.flatMap(({space,details}) => details?.sourceLayoutId ? [[details.sourceLayoutId,space.id]] : []));
    const liveIds = new Set(spaces.filter(item=>item.details).map(item=>item.space.id));
    const candidates = saved.plans.some(plan=>plan.id==="original") || !initialLayout.some(bed=>source.has(bed.id))
      ? saved.plans : [...saved.plans,{id:"original",name:"Saved nine-bed plan",positions:initialLayout.filter(validPosition)}];
    return candidates.map(plan=>{
      const used = new Set<string>();
      const positions = plan.positions.map(position=>{
        const id = position.spaceId || source.get(position.id);
        if (!id || !liveIds.has(id) || used.has(id)) return { ...position, spaceId:undefined };
        used.add(id);
        return { ...position, spaceId:id };
      });
      return {...plan,positions,hasUnlinked:positions.some(position=>!position.spaceId)};
    }).filter(plan=>plan.positions.length>0);
  },[saved,spaces]);
  const [chosen,setChosen] = useState<string>();
  const plan = plans.find(value=>value.id===(chosen??saved.selected)) ?? plans[0];
  const monthName = replayMonths[month-1];
  const cards = spaces.map(({space,details})=>{
    const snapshots = (details?.plants ?? []).map(plant=>({ plant, stage:bedReplayAt(plant,garden.year,month,frost,details?.entries) }));
    const open = snapshots.filter(item=>item.stage.label==="Open spot").length;
    const cropped = snapshots.filter(item=>!["waiting","finished","cool"].includes(item.stage.stage));
    const art = cropped.filter(item=>item.stage.timing?.art || (item.stage.timing && replaySeedlingArt[item.stage.timing.id])).slice(0,3);
    return {space,details,snapshots,open,cropped,art};
  });
  const byId = new Map(cards.map(card=>[card.space.id,card]));
  function illustrations(card:typeof cards[number]) {
    return <span className={styles.illustrations} aria-hidden="true">
      {card.art.map(({plant,stage})=>{
        const seed=stage.art==="seedling" && stage.timing && replaySeedlingArt[stage.timing.id];
        return <span key={plant.id}>
          {seed ?
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={`/art/harvest-watercolor/${seed}.webp`} width="72" height="72" alt=""/> :
          <LayoutPlantArt plant={{name:plant.name,...stage.timing?.art}}/>}
        </span>;
      })}
    </span>;
  }
  return <section className="interior-page" aria-label="Garden Replay" tabIndex={-1} ref={focusPage}>
    <button type="button" className="seasonal-outline mb-3 min-h-11 rounded-lg border px-4 text-sm" onClick={onBack}>← Back to {garden.name}</button>
    <InteriorHeader title="Garden Replay" eyebrow={`${garden.name} · ${garden.year}`}
      description="See all your beds together. Choose a month, then open any bed to see its plant timeline and photo memories."/>
    <div className={styles.toolbar}>
      <label htmlFor={slider}><strong>{monthName} {garden.year}</strong><span>{spaces.length} {spaces.length===1?"growing space":"growing spaces"}</span></label>
      <input type="range" id={slider} aria-label="Garden replay month" aria-valuetext={monthName} min="1" max="12" value={month} onChange={event=>onMonth(Number(event.target.value))}/>
      <div className={styles.months} role="group" aria-label="Choose a garden replay month">
        {replayMonths.map((name,index)=><button key={name} type="button" aria-label={name} aria-pressed={month===index+1} onClick={()=>onMonth(index+1)}>{name.slice(0,3)}</button>)}
      </div>
    </div>
    {plan && <section className={styles.mapSection} aria-label="Saved layout">
      <div className={styles.mapHeader}><div><h2>Saved layout</h2><p>Beds are shown in their saved positions. All growing spaces are listed below.</p></div>
        {plans.length>1 && <label>Layout<select value={plan.id} onChange={event=>setChosen(event.target.value)}>
          {plans.map(value=><option key={value.id} value={value.id}>{value.name}</option>)}
        </select></label>}
      </div>
      <div className={styles.map}>{plan.positions.map(position=>{
        const card = position.spaceId ? byId.get(position.spaceId) : undefined;
        const style = {left:`${position.x}%`,top:`${position.y}%`,width:`${position.w}%`,height:`${position.h}%`};
        if (!card) return <span key={position.id} className={styles.mapUnlinked} style={style}><span className={styles.mapName}>{position.name}</span><small>Not linked</small></span>;
        return <button type="button" key={position.id} className={styles.mapBed}
          aria-label={`Open ${card.space.name} from layout`}
          style={style}
          onClick={()=>onOpenBed(card.space.id)}>
          {illustrations(card)}<span className={styles.mapName}>{card.space.name}</span>
        </button>;
      })}</div>
      {plan.hasUnlinked && <p className="seasonal-muted mt-2 text-sm">Beds marked “Not linked” need a growing space linked in Plan &amp; Design before they can open Bed Replay.</p>}
    </section>}
    <section className={styles.bedSection} aria-label="All beds">
      <h2>All beds</h2>
      {!plan && spaces.length>0 && <p className="seasonal-muted">Overview of your growing spaces, not a measured layout.</p>}
      {!spaces.length && <p className="seasonal-muted">Add a growing space in My Gardens to start replaying this garden.</p>}
      <div className={styles.beds}>{cards.map(card=><button key={card.space.id} className={styles.bed} type="button"
        disabled={!card.details} aria-label={`Open Bed Replay for ${card.space.name}`} onClick={()=>onOpenBed(card.space.id)}>
        <span className={styles.silhouette} data-round={!!card.space.diameter_inches}>{illustrations(card)}</span>
        <span className={styles.name}>{card.space.name}</span>
        <span className={styles.metadata}>{card.space.type} · {spaceSize(card.space)}</span>
        {card.details ? <><span className={styles.crops}>{card.cropped.length ? card.cropped.slice(0,3).map(item=>item.plant.name).join(" · ") : "No growing plants shown this month"}</span>
          {card.open>0 && <span className={styles.open}>{card.open} dated {card.open===1?"opening":"openings"}</span>}</> :
          <span className={styles.metadata}>This bed’s saved details could not be read.</span>}
      </button>)}</div>
    </section>
  </section>;
}
