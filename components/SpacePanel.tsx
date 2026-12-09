"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import BedReplay from "@/components/BedReplay";
import type {BedDraft} from "@/lib/bed-draft";
import SeasonMemory from "@/components/SeasonMemory";
import {isSeasonPin,type SeasonPin} from "@/lib/season-memory";
import type {GardenMonth} from "@/lib/garden-progression";
import type {IllustratedBed} from "@/lib/illustrated-garden";
import type {ReplayRegion} from "@/lib/bed-replay";
import type { VaultPlant } from "@/components/PlantVault";
import { plantChoices, resolvePlantCategory } from "@/lib/plant-picker";
import { CompanionPlanting, CompanionBedCheck } from "@/components/CompanionPlanting";
import Dialog from "@/components/ui/Dialog";
import EditableSpaceName from "@/components/EditableSpaceName";
import InteriorHeader from "@/components/InteriorHeader";
import VegetableSoilGuidance from "@/components/VegetableSoilGuidance";
import { Field } from "@/components/SpaceEditor";
import {
  localDate,
  suggestedSpacing,
  spaceSize,
  spaceSummary,
  type Space,
  type SpaceDetails,
  type Plant,
  type Entry,
} from "@/lib/garden";

export default function SpacePanel({
  space,
  vault = [],
  gardenYear,
  gardenName,
  springFrost,
  fallFrost,
  replayRegion,
  userId,
  busy,
  initialSpacing,
  initialCrop,
  initialPanel = "plants",
  fullPage = false,
  replayMonth,replayYear,crossYear,artwork,
  onReplayMonth,onReplayDate,
  onOpenReplay,onRotationPlan,
  focusPage,
  onClose,
  onEdit,
  onRename,
  onSave,
  onSavePins,
  onSaveDates,
  draftGardens,
  onCreateDraftBed,
}: {
  space: Space;
  vault?: VaultPlant[];
  gardenName?: string;
  gardenYear?: number;
  springFrost?: string | null;
  fallFrost?: string | null;
  replayRegion?: ReplayRegion;
  userId: string;
  busy: boolean;
  initialSpacing?: number;
  initialCrop?: string;
  initialPanel?: "plants" | "replay";
  fullPage?: boolean;
  replayMonth?: number;replayYear?:number;crossYear?:boolean;artwork?:IllustratedBed;onReplayDate?:(date:GardenMonth)=>void;
  onReplayMonth?: (month:number)=>void;
  onOpenReplay?: ()=>void;onRotationPlan?:()=>void;
  focusPage?: (section:HTMLElement|null)=>void;
  onClose: () => void;
  onEdit: () => void;
  onRename: (name:string,updatedAt:string)=>Promise<string|null>;
  onSave: (details: SpaceDetails) => Promise<boolean>;
  onSaveDates: (id:string,planted:string,cleared:string)=>Promise<boolean>;
  onSavePins: (pins: SeasonPin[]) => Promise<boolean>;
  draftGardens?: {id:string;name:string}[];
  onCreateDraftBed?: (draft:BedDraft,id:string,name:string)=>Promise<boolean>;
}) {
  const summary = spaceSummary(space),
    details = summary.details;
  const [plantEditor, setPlantEditor] = useState<string | null>(
    initialSpacing ? "new" : null,
  );
  const [selection, setSelection] = useState("");
  const choices = plantChoices(vault, "All");
  const selected = plantChoices(vault, "All").find(p => p.id === selection);
  const [plantName, setPlantName] = useState(initialCrop ?? "");
  const [plantSpacing, setPlantSpacing] = useState(String(initialSpacing ?? 12));
  const [plantStatus, setPlantStatus] = useState<Plant["status"]>("Growing");
  const suggested = suggestedSpacing(plantName);
  const [message, setMessage] = useState("");
  const [panel,setPanel]=useState<string>(initialPanel);
  const [removing, setRemoving] = useState<string | null>(null);
  const year=gardenYear ?? Number(localDate().slice(0,4));
  const pins=Array.isArray(details.seasonPins)?details.seasonPins.filter(isSeasonPin):[];
  const [editingDates,setEditingDates]=useState(false);
  const formRef=useRef<HTMLFormElement>(null);
  useEffect(()=>{
    if(editingDates && panel==="plants")formRef.current?.querySelector<HTMLInputElement>('input[name="planted"]')?.focus();
  },[editingDates,panel,plantEditor]);
  function editSavedDates(id:string){
    const record=details.plants.find(p=>p.id===id);
    if(!record)return;
    setPlantEditor(record.id);setSelection("");setPlantName(record.name);
    setPlantStatus(record.status);setPlantSpacing(String(record.spacing));
    setMessage("");setEditingDates(true);setPanel("plants");
  }
  const editedPlant = details.plants.find((p) => p.id === plantEditor);
  // The guidance and saved record use the same category after a custom rename.
  const guidanceCategory = resolvePlantCategory(plantName, selected, editedPlant);
  async function savePlant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget),
      quantity = Number(f.get("quantity")),
      spacing = Number(f.get("spacing"));
    const name = String(f.get("name") || "").trim();
    if (
      !name ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 10000 ||
      !Number.isFinite(spacing) ||
      spacing <= 0 ||
      spacing > 10000
    ) {
      setMessage(
        "Use a plant name, a positive whole quantity, and positive spacing.",
      );
      return;
    }
    const variety = String(f.get("variety") || "").trim();
    const plantingMethod=f.get("plantingMethod");
    const plant: Plant = {
      id: editedPlant?.id ?? crypto.randomUUID(),
      name,
      vaultPlantId: selected?.source === "vault" && selected.variety === variety ? selected.id.slice(6) : editedPlant?.name === name && editedPlant.variety === variety ? editedPlant.vaultPlantId : undefined,
      category: resolvePlantCategory(name, selected, editedPlant),
      variety,
      quantity,
      spacing,
      planted: String(f.get("planted") || ""),
      ...(plantingMethod==="transplant"||plantingMethod==="direct-sow"?{plantingMethod}:{}),
      ...(f.get("seasonYear")==="on" ? {seasonYear:year} : {}),
      ...(f.get("cleared") ? {cleared:String(f.get("cleared"))} : {}),
      status: String(f.get("status")) as Plant["status"],
    };
    const saved = await onSave({
      ...details,
      plants: editedPlant
        ? details.plants.map((p) => (p.id === plant.id ? plant : p))
        : [...details.plants, plant],
    });
    setMessage(
      saved
        ? "Plant saved."
        : "Plant was not saved. Check the dashboard message.",
    );
    if (saved) setPlantEditor(null);
  }
  function closeSavedDates(){
    setEditingDates(false);setPlantEditor(null);setPanel("replay");
  }
  async function saveSavedDates(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!editedPlant || busy)return;
    const f=new FormData(event.currentTarget);
    const planted=String(f.get("planted") || ""),cleared=String(f.get("cleared") || "");
    if(planted && cleared && cleared<planted){setMessage("The clearing date must be on or after planting.");return;}
    const saved=await onSaveDates(editedPlant.id,planted,cleared);
    setMessage(saved?"Saved dates updated.":"Dates were not saved. Check your connection and try again.");
    if(saved)closeSavedDates();
  }
  async function saveLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      f = new FormData(form);
    const kind = String(f.get("kind")) as Entry["kind"];
    const text = String(f.get("text") || "").trim() || `${kind} recorded.`;
    const entry: Entry = {
      id: crypto.randomUUID(),
      date: String(f.get("date")),
      kind,
      text,
    };
    const saved = await onSave({
      ...details,
      entries: [entry, ...details.entries],
    });
    setMessage(
      saved
        ? "Activity saved."
        : "Activity was not saved. Check the dashboard message.",
    );
    if (saved) form.reset();
  }
  const title = <EditableSpaceName name={space.name} updatedAt={space.updated_at} busy={busy} onSave={onRename}/>;
  const content = <>
      <p className="seasonal-muted">
        {space.type} · {spaceSize(space)}
        {space.sun_exposure ? ` · ${space.sun_exposure}` : ""}
      </p>
      {(!fullPage || panel!=="replay") && <p className="mt-2">
        {summary.plants} active/planned plants ·{" "}
        {summary.capacity === null
          ? "Set dimensions to estimate capacity"
          : `${summary.capacity}% estimated capacity`}
      </p>}
      {(!fullPage || panel!=="replay") && summary.capacity !== null && <details className="capacity-explanation"><summary>How capacity is estimated</summary><p className="seasonal-muted mt-2 text-sm">
        {summary.occupied.toFixed(2)} sq ft needed ÷ {summary.area.toFixed(2)} sq ft of bed surface. Each plant uses its saved spacing × spacing; depth does not increase planting room.
        {summary.capacity > 100 && <span className="block font-bold">This plan exceeds the available surface area. Review spacing or move some plants to another space.</span>}
      </p></details>}
      {details.notes && (
        <p className="mt-3 whitespace-pre-wrap break-words">{details.notes}</p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={onEdit}
        className="seasonal-link mt-3 min-h-11 font-bold underline"
      >
        Edit space details
      </button>
      {message && (
        <p role="status" className="seasonal-icon mt-3 rounded-xl p-3 text-sm">
          {message}
        </p>
      )}

      <div className="detail-tabs" role="group" aria-label="Growing space views"><button aria-pressed={panel==="plants"} onClick={()=>setPanel("plants")}>Plants</button><button aria-pressed={panel==="log"} onClick={()=>setPanel("log")}>Garden Log</button><button aria-pressed={panel==="replay"} onClick={()=>onOpenReplay ? onOpenReplay() : setPanel("replay")}>Bed Replay</button></div>
      {(panel==="replay" || editingDates) && <div hidden={panel!=="replay"}><BedReplay key={space.id} bed={space.name} year={year} plants={details.plants} replayYear={replayYear} crossYear={crossYear} artwork={artwork} onReplayDate={onReplayDate} replayMonth={replayMonth} onReplayMonth={onReplayMonth} entries={details.entries} frost={springFrost} fallFrost={fallFrost} region={replayRegion} onEditSavedDates={editSavedDates}
        memory={(month,canvas)=><SeasonMemory canvas={canvas} bed={space.name} year={year} plants={details.plants} pins={pins} month={month} dimensions={space} busy={busy}
          context={{owner:userId,garden:space.garden_id,space:space.id}} onRotationPlan={onRotationPlan} onPins={onSavePins} draftGardens={draftGardens} onCreateDraftBed={onCreateDraftBed}/>}/></div>}
      <section hidden={panel!=="plants"} className="space-plants-panel mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="seasonal-heading text-xl font-bold">Plants</h3>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setEditingDates(false);setPlantEditor("new");
              setPlantName("");
              setPlantStatus("Growing");
              setSelection("");
              setPlantSpacing(String(initialSpacing ?? 12));
              setMessage("");
            }}
            className="seasonal-outline min-h-11 rounded-xl border px-3 py-2 font-bold"
          >
            + Add Plant
          </button>
        </div>
        {!details.plants.length && (
          <p className="seasonal-muted mt-3">
            No plants recorded. Add what you’re growing or planning.
          </p>
        )}
        <CompanionBedCheck plants={details.plants} />
        <ul className="mt-3 space-y-3">
          {details.plants.map((p) => (
            <li key={p.id} className="rounded-xl bg-black/5 p-4">
              <p className="break-words font-bold">
                {p.name}
                {p.variety ? ` · ${p.variety}` : ""}
              </p>
              <p className="seasonal-muted text-sm">
                {p.quantity} plants · {p.spacing}-inch spacing · {p.status}
                {p.planted ? ` · ${p.planted}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {setEditingDates(false);setPlantEditor(p.id);setSelection("");setPlantName(p.name);setPlantStatus(p.status);setPlantSpacing(String(p.spacing));}}
                  className="seasonal-link min-h-11 font-bold underline"
                  aria-label={`Edit ${p.name}`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRemoving(p.id)}
                  className="seasonal-muted min-h-11 underline"
                  aria-label={`Remove ${p.name}`}
                >
                  Remove
                </button>
              </div>
              <details className="mt-2"><summary className="seasonal-link cursor-pointer text-sm">Companion planting for {p.name}</summary><CompanionPlanting name={p.name} /></details>
              {removing === p.id && (
                <div className="mt-2">
                  <p className="text-sm">
                    Remove this plant record? Mark it Finished instead to keep
                    its history.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    className="seasonal-link mr-4 min-h-11 font-bold"
                    onClick={async () => {
                      if (
                        await onSave({
                          ...details,
                          plants: details.plants.filter(
                            (item) => item.id !== p.id,
                          ),
                        })
                      ) {
                        setRemoving(null);
                        setPlantEditor(null);
                        setMessage("Plant removed.");
                      }
                    }}
                  >
                    Confirm removal
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoving(null)}
                    className="min-h-11 underline"
                  >
                    Keep plant
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {editingDates && editedPlant && <form key={'dates-'+editedPlant.id} ref={formRef} onSubmit={saveSavedDates} className="space-plant-form seasonal-icon mt-4 rounded-2xl p-4">
          <h4 className="mb-2 font-bold">Edit saved dates for {editedPlant.name}</h4>
          <p className="mb-3 text-sm">These dates update your saved plant record. For a what-if scenario, use Preview dates in Bed Replay instead.</p>
          <fieldset disabled={busy} className="space-y-3">
            <Field name="planted" label="Planting date (optional)" value={editedPlant.planted} type="date"/>
            <Field name="cleared" label="Date this spot was cleared (optional)" value={editedPlant.cleared} type="date"/>
            <button type="submit" className="seasonal-button rounded-xl px-4 py-3 font-bold">{busy ? "Saving…" : "Save dates"}</button>
            <button type="button" onClick={closeSavedDates} className="min-h-11 px-3 underline">Cancel</button>
          </fieldset>
        </form>}
        {!editingDates && plantEditor && (
          <form
            key={plantEditor}
            onChange={event => {
              const target = event.target;
              if (target instanceof HTMLInputElement && target.name === "name") setPlantName(target.value);
            }}
            onSubmit={savePlant}
            className="space-plant-form seasonal-icon mt-4 rounded-2xl p-4"
          >
            <h4 className="mb-3 font-bold">
              {editedPlant ? "Edit Plant" : "Add Plant"}
            </h4>
            <fieldset disabled={busy} className="space-y-3 disabled:opacity-60">
              <label className="block text-sm font-bold">Choose a plant
                <select aria-label="Choose a plant" value={selection} onChange={e => {
                  setSelection(e.target.value);
                  const choice = choices.find(p => p.id === e.target.value);
                  if (choice) {setPlantName(choice.name);const spacing=suggestedSpacing(choice.name);if(spacing)setPlantSpacing(String(spacing));} else {setPlantName(editedPlant?.name ?? "");}
                }} className="seasonal-input mt-1 w-full rounded-xl border p-3">
                  <option value="">Enter a custom plant below</option>
                  {selected && !choices.some(p => p.id === selected.id) && <option value={selected.id}>{selected.name} · selected</option>}
                  {["vault","catalog"].map(source => <optgroup key={source} label={source === "vault" ? "Your Plant Vault" : "Plant catalog"}>{choices.filter(p => p.source === source).map(p => <option key={p.id} value={p.id}>{p.name}{p.variety ? ` · ${p.variety}` : ""}</option>)}</optgroup>)}
                </select>
              </label>
              <p className="seasonal-muted text-sm">Choose from your Vault or the plant catalog. Catalog selections join your Vault when saved.</p>
              {selected ? <>
                <input type="hidden" name="name" value={selected.name} />
                <Field key={selected.id} name="variety" label="Variety (optional)" value={selected.variety} maxLength={100} />
              </> : <>
                <label className="block text-sm font-bold">Plant name<input name="name" value={plantName} onChange={event => setPlantName(event.target.value)} required maxLength={100} placeholder="Enter a plant not listed…" className="seasonal-input mt-1 w-full rounded-xl border p-3" /></label>
                <Field name="variety" label="Variety (optional)" value={editedPlant?.variety} maxLength={100} />
              </>}
              <VegetableSoilGuidance
                name={selected?.name ?? plantName}
                category={guidanceCategory}
                spaceId={space.id}
                spaceType={space.type}
                raisedBedBase={details.raisedBedBase}
                mode="contextual"
                headingLevel={5}
              />
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-bold">
                  Quantity
                  <input
                    name="quantity"
                    type="number"
                    min="1"
                    max="10000"
                    step="1"
                    defaultValue={editedPlant?.quantity ?? 1}
                    required
                    className="seasonal-input mt-1 w-full rounded-xl border p-3"
                  />
                </label>
                <label className="block text-sm font-bold">Spacing (inches)
                  <input name="spacing" type="number" min="0.01" max="10000" step="any" required value={plantSpacing} onChange={event => setPlantSpacing(event.target.value)} className="seasonal-input mt-1 w-full rounded-xl border p-3" />
                </label>
              </div>
              <p className="seasonal-muted text-xs">
                Spacing is the distance between plant centers, in inches—not the number of plants. Follow your seed packet or variety’s instructions.
                {suggested !== undefined && <span className="mt-2 block">Suggested starting spacing: {suggested} inches. <button type="button" onClick={() => setPlantSpacing(String(suggested))} className="seasonal-link min-h-11 font-bold underline">Use {suggested}-inch spacing</button></span>}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  name="planted"
                  label="Planting date (optional)"
                  value={editedPlant?.planted ?? ""}
                  type="date"
                />
                <label className="block text-sm font-bold">
                  Status
                  <select
                    aria-label="Status"
                    name="status"
                    value={plantStatus}
                    onChange={event => setPlantStatus(event.target.value as Plant["status"])}
                    className="seasonal-input mt-1 w-full rounded-xl border p-3"
                  >
                    <option>Growing</option>
                    <option>Planned</option>
                    <option>Finished</option>
                  </select>
                </label>
              </div>
              {(/\bgarlic\b/i.test(plantName)||/\bmusic\b/i.test(plantName))&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" name="seasonYear" defaultChecked={editedPlant?.seasonYear===year}/> Prior fall garlic belongs to the {year} season</label>}
              <label className="block text-sm font-semibold">Planting method (optional)
                <select key={editedPlant?.id??"new"} name="plantingMethod" defaultValue={editedPlant?.plantingMethod??""} className="seasonal-input mt-1 w-full rounded-xl border p-3">
                  <option value="">Not specified</option><option value="transplant">Transplant</option><option value="direct-sow">Direct sow</option>
                </select>
              </label>
              <Field name="cleared" label="Date this spot was cleared (optional)" value={editedPlant?.cleared ?? ""} type="date" />
              <CompanionBedCheck plants={details.plants} candidate={plantName} excludeId={editedPlant?.id} candidateStatus={plantStatus} />
              {plantName.trim() && <details><summary className="seasonal-link cursor-pointer text-sm">See companion guide for {plantName}</summary><CompanionPlanting name={plantName} /></details>}
              <div className="flex flex-wrap gap-3">
                <button
                  className="seasonal-button rounded-xl px-4 py-3 font-bold text-white"
                  type="submit"
                >
                  {busy ? "Saving…" : "Save Plant"}
                </button>
                <button
                  type="button"
                  onClick={() => setPlantEditor(null)}
                  className="min-h-11 px-3 underline"
                >
                  Cancel
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </section>

      <section hidden={panel!=="log"} className="space-log-panel mt-6">
        <h3 className="seasonal-heading text-xl font-bold">Garden Log</h3>
        <form onSubmit={saveLog} className="mt-3 space-y-3">
          <fieldset disabled={busy} className="space-y-3 disabled:opacity-60">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-bold">
                Activity
                <select
                  aria-label="Activity"
                  name="kind"
                  className="seasonal-input mt-1 w-full rounded-xl border p-3"
                >
                  <option>Note</option>
                  <option>Watering</option>
                  <option>Harvest</option>
                  <option>Pests</option>
                </select>
              </label>
              <Field
                label="Activity date"
                name="date"
                type="date"
                value={localDate()}
                required
              />
            </div>
            <label className="block text-sm font-bold">
              What happened?
              <textarea
                name="text"
                rows={2}
                maxLength={5000}
                placeholder="Picked 2 lb of tomatoes, watered the bed…"
                className="seasonal-input mt-1 w-full rounded-xl border p-3"
              />
            </label>
            <p className="seasonal-muted text-xs">
              Description is optional. Save Plant above saves your plant without a garden log entry.
            </p>
            <button
              type="submit"
              className="seasonal-button rounded-xl px-4 py-3 font-bold text-white"
            >
              {busy ? "Saving…" : "Save Activity"}
            </button>
          </fieldset>
        </form>
        {!details.entries.length && (
          <p className="seasonal-muted mt-4">No activity recorded yet.</p>
        )}
        <ul className="mt-4 space-y-3">
          {details.entries.map((e) => (
            <li key={e.id} className="rounded-xl bg-black/5 p-4">
              <p className="text-sm font-bold">
                {e.kind} · {e.date}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words">{e.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <details className="mt-6 border-t border-[var(--border)] pt-4">
        <summary className="min-h-11 cursor-pointer font-bold">
          Archive this space
        </summary>
        <p className="seasonal-muted mt-2 text-sm">
          Archive removes this space from active totals. Its plants and log are
          kept, and you can restore it.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (await onSave({ ...details, archived: true })) onClose();
          }}
          className="seasonal-outline mt-3 rounded-xl border px-4 py-3 font-bold"
        >
          Archive Space
        </button>
      </details>
  </>;
  if (!fullPage) return <Dialog title={space.name} onClose={onClose} wide={panel==="replay"} titleContent={title}>{content}</Dialog>;
  return <section className="interior-page bed-replay-page" data-compact={new Set(details.plants.map(p=>p.name.trim().toLowerCase())).size===1} tabIndex={-1} ref={focusPage} aria-label={`Bed Replay for ${space.name}`}>
    <button type="button" onClick={onClose} className="seasonal-outline mb-3 min-h-11 rounded-lg border px-4 text-sm">← Back to {gardenName || "garden"}</button>
    <InteriorHeader title={space.name} eyebrow={gardenName ? `${gardenName} · Bed Replay` : "Bed Replay"}
      description="Follow this bed through the season, from planting to harvest and photo memories."/>
    {content}
  </section>;
}
