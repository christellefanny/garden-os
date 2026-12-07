"use client";

import { useRef, useState, type FormEvent } from "react";
import type { VaultPlant } from "@/components/PlantVault";
import type { SpaceInput } from "@/components/SpaceEditor";
import { suggestedSpacing, type Garden, type Plant, type SpaceDetails } from "@/lib/garden";
import { plantChoices } from "@/lib/plant-picker";
import { advisePlant, plantingCrops, plantingDay, validClimate, type PlantingClimate } from "@/lib/planting-now";
import { savePlantingLocation } from "@/lib/planting-location-store";

export type GuidedGardenDraft = {
  gardenId: string;
  garden: Omit<Garden, "id">;
  space?: { id: string; input: SpaceInput };
  plants: Plant[];
};

type SpaceType = "Raised Bed" | "In-ground Bed" | "Container";
type Sun = "Full sun" | "Part sun" | "Shade";
const presets: Record<SpaceType, { length: number; width: number; diameter: number }> = {
  "Raised Bed": { length: 8, width: 4, diameter: 16 },
  "In-ground Bed": { length: 12, width: 10, diameter: 16 },
  "Container": { length: 0, width: 0, diameter: 16 },
};
const starterNames: Record<Sun, string[]> = {
  "Full sun": ["Tomato", "Bean", "Bell Pepper", "Basil", "Zinnia", "Marigold"],
  "Part sun": ["Lettuce", "Spinach", "Chives", "Parsley", "Dill", "Radish"],
  Shade: ["Shade Flower Mix", "Hydrangea"],
};
const cropIds: Record<string, string> = {
  Tomato: "tomato", Lettuce: "lettuce", Spinach: "spinach", Radish: "radish", Kale: "kale", Pea: "peas",
  Garlic: "garlic", "Bell Pepper": "pepper", Basil: "basil", Zinnia: "zinnia",
};
const inputClass = "seasonal-input mt-1 w-full rounded-xl border p-3";
const primary = "seasonal-button min-h-11 rounded-xl px-4 py-2";
const secondary = "seasonal-outline min-h-11 rounded-xl border px-4 py-2";

export default function GuidedGardenSetup({
  guest, locationDefault, vault, onSave, onSaved, onBusyChange, onCancel,
}: {
  guest?: boolean;
  locationDefault?: PlantingClimate;
  vault: VaultPlant[];
  onSave: (draft: GuidedGardenDraft) => Promise<Garden>;
  onSaved: (garden: Garden) => void;
  onBusyChange?: (busy: boolean) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [location, setLocation] = useState(locationDefault?.place ?? "");
  const [climate, setClimate] = useState(locationDefault);
  const [year, setYear] = useState(() => String(new Date().getFullYear()));
  const [type, setType] = useState<SpaceType>("Raised Bed");
  const [spaceName, setSpaceName] = useState("");
  const [length, setLength] = useState("8");
  const [width, setWidth] = useState("4");
  const [diameter, setDiameter] = useState("16");
  const [sun, setSun] = useState<Sun>("Full sun");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const pending = useRef<GuidedGardenDraft | null>(null);
  const triedZip = useRef("");
  const saving = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const yearValue = Number(year);
  const selectedClimate = climate && (climate.zip === location.trim() || climate.place === location.trim()) ? climate : undefined;
  const choices = plantChoices(vault, "All");
  const shown = query.trim() ? plantChoices(vault, "All", query) : starterNames[sun].flatMap(starter => {
    const match = choices.find(p => p.name.toLowerCase() === starter.toLowerCase());
    return match ? [match] : [];
  });
  const spaceLabel = spaceName.trim() || (type === "Container" ? "First container" : "First bed");

  function move(next: number) {
    setError("");
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function chooseType(next: SpaceType) {
    setType(next);
    setLength(String(presets[next].length));
    setWidth(String(presets[next].width));
    setDiameter(String(presets[next].diameter));
  }
  async function lookup() {
    const zip = location.trim();
    if (!/^\d{5}$/.test(zip) || lookupBusy) return;
    triedZip.current = zip;
    setLookupBusy(true);
    setLookupError("");
    try {
      const response = await fetch("/api/planting-location", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zip }), signal: AbortSignal.timeout(30000),
      });
      const result: unknown = await response.json();
      if (!response.ok || !validClimate(result)) throw new Error("We couldn’t verify that ZIP. You can still continue.");
      setClimate(result);
    } catch {
      setLookupError("Local estimates are unavailable. You can continue and check them later.");
    } finally { setLookupBusy(false); }
  }
  function makeDraft(withSpace: boolean, withPlants: boolean): GuidedGardenDraft {
    const plants: Plant[] = withSpace && withPlants ? selected.flatMap(id => {
      const p = choices.find(candidate => candidate.id === id);
      return p ? [{
        id: crypto.randomUUID(), name: p.name, variety: p.variety, quantity: 1,
        spacing: suggestedSpacing(p.name) ?? 12,
        category: p.category, ...(p.source === "vault" ? { vaultPlantId: p.id.slice(6) } : {}),
        planted: "", status: "Planned" as const,
      }] : [];
    }) : [];
    const details: SpaceDetails = { garden_os: 1, notes: "", plants, entries: [] };
    return {
      gardenId: crypto.randomUUID(),
      garden: { name: name.trim(), year: yearValue, location: selectedClimate?.place || location.trim() || null, hardiness_zone: selectedClimate?.zone ?? null },
      ...(withSpace ? { space: { id: crypto.randomUUID(), input: {
        name: spaceLabel, type, length_feet: type === "Container" ? null : Number(length),
        width_feet: type === "Container" ? null : Number(width), diameter_inches: type === "Container" ? Number(diameter) : null,
        depth_feet: null, sun_exposure: sun, irrigation: null, soil_type: null, notes: JSON.stringify(details),
      } } } : {}),
      plants,
    };
  }
  async function finish(withSpace: boolean, withPlants: boolean) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    pending.current ??= makeDraft(withSpace, withPlants);
    try {
      const garden = await onSave(pending.current);
      if (selectedClimate) {
        try { savePlantingLocation(selectedClimate); } catch { /* The garden has already saved. */ }
      }
      onSaved(garden);
    } catch (reason) {
      setRetrying(true);
      setError(reason instanceof Error && reason.message ? reason.message : "The setup could not finish saving. Try again; successful steps won’t be duplicated.");
    } finally {
      saving.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 1) {
      if (!name.trim() || !Number.isInteger(yearValue) || yearValue < 1900 || yearValue > 2200) {
        setError("Enter a garden name and a growing year from 1900 to 2200.");
        return;
      }
      if (!selectedClimate && !lookupBusy && /^\d{5}$/.test(location.trim()) && triedZip.current !== location.trim()) {
        await lookup();
        // Keep any location error and the verification result visible on this step.
        return;
      }
      move(2);
    }
    else if (step === 2) move(3);
    else if (step === 3) void finish(true, true);
  }
  return <section>
    <ol aria-label="Garden setup progress" className="mb-4 grid grid-cols-3 gap-1 text-center text-xs font-bold">
      {["Garden", "Growing space", "First plants"].map((label,index)=><li key={label} className="rounded-lg border border-[var(--border)] px-1 py-2" aria-current={step === index+1 ? "step" : undefined}>{index+1}. {label}</li>)}
    </ol>
    <h3 ref={heading} tabIndex={-1} className="seasonal-heading text-lg font-bold">
      {step === 1 ? "Name your garden" : step === 2 ? "Choose your first growing space" : "Pick your first plants"}
    </h3>
    {retrying ? <div className="mt-4 space-y-3">
      {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
      <button type="button" className={primary} disabled={busy} onClick={()=>void finish(false,false)}>{busy ? "Saving…" : "Retry saving this setup"}</button>
      <button type="button" className="ml-3 min-h-11 underline" disabled={busy} onClick={onCancel}>Close</button>
    </div> : <form className="mt-3 space-y-4" onSubmit={submit}>
      <fieldset disabled={busy} className="space-y-4 disabled:opacity-70">
        {step === 1 && <>
          <label className="block text-sm font-bold">Garden Name<input className={inputClass} required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Backyard garden" /></label>
          <label className="block text-sm font-bold">Growing year<input className={inputClass} type="number" required min="1900" max="2200" value={year} onChange={e=>setYear(e.target.value)} /></label>
          <label className="block text-sm font-bold">ZIP code or city (optional)<input className={inputClass} maxLength={100} disabled={lookupBusy} value={location} onChange={e=>{setLocation(e.target.value);setLookupError("");}} placeholder="ZIP code or City, State" /></label>
          {!selectedClimate && /^\d{5}$/.test(location.trim()) && <button type="button" className={secondary} onClick={()=>void lookup()} disabled={lookupBusy}>{lookupBusy ? "Checking location…" : "Find my growing zone"}</button>}
          {selectedClimate && <p role="status" className="seasonal-muted text-sm">{selectedClimate.place} · Zone {selectedClimate.zone.toUpperCase()}{selectedClimate.lastSpringFrost && selectedClimate.firstFallFrost ? ` · Local frost estimates: ${selectedClimate.lastSpringFrost} spring / ${selectedClimate.firstFallFrost} fall.` : " · No dependable annual frost dates found."} Calendar dates aren’t changed automatically.</p>}
          {lookupError && <p role="status" className="seasonal-muted text-sm">{lookupError}</p>}
        </>}
        {step === 2 && <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Growing space type">
            {(Object.keys(presets) as SpaceType[]).map(option=><button type="button" key={option} aria-pressed={type === option} className={type === option ? primary : secondary} onClick={()=>chooseType(option)}>{option}</button>)}
          </div>
          <label className="block text-sm font-bold">Space name (optional)<input className={inputClass} maxLength={100} value={spaceName} onChange={e=>setSpaceName(e.target.value)} placeholder={spaceLabel} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            {type === "Container" ? <label className="text-sm font-bold">Diameter (inches)<input className={inputClass} required type="number" min="1" max="120" step="0.5" value={diameter} onChange={e=>setDiameter(e.target.value)} /></label> : <>
              <label className="text-sm font-bold">Length (feet)<input className={inputClass} required type="number" min="0.5" max="200" step="0.5" value={length} onChange={e=>setLength(e.target.value)} /></label>
              <label className="text-sm font-bold">Width (feet)<input className={inputClass} required type="number" min="0.5" max="200" step="0.5" value={width} onChange={e=>setWidth(e.target.value)} /></label>
            </>}
          </div>
          <label className="block text-sm font-bold">Sun exposure<select className={inputClass} value={sun} onChange={e=>setSun(e.target.value as Sun)}><option value="Full sun">Full sun (6+ hours)</option><option value="Part sun">Part sun (3–6 hours)</option><option value="Shade">Shade</option></select></label>
        </>}
        {step === 3 && <>
          <p className="seasonal-muted text-sm">Starting ideas for {sun.toLowerCase()}. Add plants you’re considering to {spaceLabel}. You can change them later.</p>
          <label className="block text-sm font-bold">Search plants<input className={inputClass} type="search" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Plant name or variety" /></label>
          <div className="grid max-h-64 gap-2 overflow-auto sm:grid-cols-2">
          {shown.map(p=>{
            const crop= !p.variety && plantingCrops.find(c=>c.id === cropIds[p.name]);
            const timing = crop && selectedClimate && yearValue === Number(plantingDay(selectedClimate).slice(0,4))
              ? advisePlant(crop,selectedClimate,plantingDay(selectedClimate)).timing : undefined;
            const picked=selected.includes(p.id);
            return <button key={p.id} type="button" aria-pressed={picked} className={`${picked ? primary : secondary} text-left`} onClick={()=>setSelected(prev=>prev.includes(p.id)?prev.filter(id=>id!==p.id):[...prev,p.id])}>
              <span className="block font-bold">{p.name}{p.variety ? ` · ${p.variety}` : ""}</span>
              <span className="block text-xs">{timing || p.category}{picked ? " · Added" : ""}</span>
            </button>;
          })}
          {!shown.length && <p className="seasonal-muted text-sm">No plants match that search.</p>}
          </div>
          <p role="status" className="seasonal-muted text-sm">{selected.length} {selected.length === 1 ? "plant" : "plants"} selected. No reminders will be added automatically.</p>
        </>}
      </fieldset>
      {guest && <p className="seasonal-muted text-sm">Your guest plan is saved in this browser. Create an account to keep it across devices.</p>}
      {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {step === 1 ? <button type="button" className={secondary} disabled={busy} onClick={onCancel}>Cancel</button> : <button type="button" className={secondary} disabled={busy} onClick={()=>move(step-1)}>Back</button>}
        {step === 2 && <button type="button" className={secondary} disabled={busy} onClick={()=>void finish(false,false)}>Save garden only</button>}
        {step === 3 && <button type="button" className={secondary} disabled={busy} onClick={()=>void finish(true,false)}>Skip plants</button>}
        <button type="submit" className={primary} disabled={busy || lookupBusy}>
          {busy ? "Saving…" : step === 1 ? "Next: Add a growing space" : step === 2 ? "Next: Pick your plants" : "Save and open my garden"}
        </button>
      </div>
    </form>}
  </section>;
}
