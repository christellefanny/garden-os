import Image from "next/image";
import { useMemo, useState } from "react";
import styles from "./SeasonAtAGlance.module.css";
import type { Garden, Space } from "@/lib/garden";
import { calendarDefaults, type CalendarOptions } from "@/lib/growing-calendar";
import { beginnerClimateKey, readBeginnerClimate } from "@/lib/beginner-climate";
import { monthSpan, seasonPlants, type SeasonPlant } from "@/lib/season-at-a-glance";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const formatDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
function dateText(date: string, year: number) {
  return formatDay.format(new Date(date + "T12:00:00Z")) + (Number(date.slice(0, 4)) === year ? "" : `, ${date.slice(0, 4)}`);
}

const illustratedCrops = [
  [/\btomato(?:es)?\b/i, "tomato"], [/\bpepper/i, "pepper"],
  [/\blettuce\b/i, "lettuce"], [/\bgarlic\b/i, "garlic"],
  [/\b(?:snap|sugar snap) pea/i, "peas"], [/\b(?:green|snap|string|bush|pole) bean/i, "beans"],
  [/\b(?:spinach|kale|radish|basil)\b/i, "named"],
] as const;

function CropRow({ row, year }: { row: SeasonPlant; year: number }) {
  const start = monthSpan(row.planting ? [row.planting, row.planting] : null, year);
  const grow = monthSpan(row.growing, year);
  const harvest = monthSpan(row.loggedHarvest ? [row.loggedHarvest, row.loggedHarvest] : row.firstHarvest, year);
  const illustrationMatch = illustratedCrops.find(([pattern]) => pattern.test(row.plant.name));
  const illustration = illustrationMatch?.[1] === "named"
    ? illustrationMatch[0].exec(row.plant.name)?.[0]?.toLowerCase() : illustrationMatch?.[1];
  const subtitle = [row.plant.variety, row.space].filter(Boolean).join(" · ");
  return (
    <li className={styles.crop}>
      <div className={styles.name}>
        <span className={styles.portrait} aria-hidden="true">{illustration ? <Image src={`/planting-now/${illustration}.webp`} alt="" width={36} height={36} sizes="36px" /> : row.icon}</span>
        <div className="min-w-0">
          <h3 className="font-bold">{row.plant.name}</h3>
          {subtitle && <p className="seasonal-muted text-xs">{subtitle}</p>}
        </div>
      </div>
      {(start || grow || harvest) && (
        <div className={styles.meter} aria-hidden="true">
          {months.map(month => <span key={month} className={styles.tick}>{month}</span>)}
          {start && <i className={`${styles.band} ${styles.plant}`} style={start}>◆</i>}
          {grow && <i className={`${styles.band} ${styles.grow}`} style={grow} />}
          {harvest && <i className={`${styles.band} ${styles.harvest}`} style={harvest}>{row.loggedHarvest ? "✓" : "✦"}</i>}
        </div>
      )}
      <p className={`seasonal-muted ${styles.dates}`}>
        {row.planting && <span>{row.plantingLabel}: {dateText(row.planting, year)}</span>}
        {row.growing && <span>Growing: {dateText(row.growing[0], year)}–{dateText(row.growing[1], year)}</span>}
        {row.loggedHarvest ? <span>Harvest logged: {dateText(row.loggedHarvest, year)}</span> : row.firstHarvest
          ? <span>First harvest estimate: {dateText(row.firstHarvest[0], year)}–{dateText(row.firstHarvest[1], year)}</span>
          : <span>No harvest estimate for this planting</span>}
        {row.frostRisk && <span>Some or all of the estimate is at or after your fall frost date.</span>}
      </p>
    </li>
  );
}

export default function SeasonAtAGlance({ userId, garden, gardens, spaces, options, currentYear, onAddPlant }: {
  userId: string;
  garden?: Garden;
  gardens: Garden[];
  spaces: Space[];
  options: CalendarOptions;
  currentYear: number;
  onAddPlant: () => void;
}) {
  const [gardenChoice, setGardenChoice] = useState("");
  const selected = gardens.find(candidate => candidate.id === gardenChoice) ?? garden ?? gardens[0];
  const year = selected?.year ?? currentYear;
  const location = selected?.location?.trim() ?? "";
  const id = selected?.id;
  const climate = useMemo(() => {
    // This view is opened on the client. Reuse only a cached lookup that
    // matches this garden and location; do not request or store any new data.
    if (!id || !location) return null;
    try {
      return readBeginnerClimate(localStorage.getItem(beginnerClimateKey(userId, id, location)), location)?.climate ?? null;
    } catch { return null; }
  }, [userId, id, location]);
  const customFrost = options.lastFrost !== calendarDefaults.lastFrost || options.firstFrost !== calendarDefaults.firstFrost;
  const useLocal = climate !== null && !customFrost;
  const lastFrost = useLocal ? climate.lastSpringFrost ?? "" : options.lastFrost;
  const firstFrost = useLocal ? climate.firstFallFrost ?? "" : options.firstFrost;
  const rows = selected ? seasonPlants(spaces, selected.id, year, lastFrost, firstFrost) : [];
  const frostNote = useLocal
    ? lastFrost && firstFrost ? "Uses this garden’s saved local growing window." : "No dependable annual frost dates for this location."
    : customFrost ? "Uses your Calendar frost planning dates." : "Uses Calendar’s default frost dates until you set local dates.";
  return (
    <section className={`seasonal-card ${styles.timeline} mt-4 rounded-2xl border p-4 sm:p-6`} aria-labelledby="season-timeline-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="modern-eyebrow">Your growing year · {year}</p>
          <h2 id="season-timeline-title" className="mt-1 font-serif text-2xl sm:text-3xl">Season at a glance</h2>
          <p className="seasonal-muted mt-2 text-sm">{selected ? `${selected.name}${selected.location ? ` · ${selected.location}` : ""}` : "See when the crops in your garden might be ready."}</p>
        </div>
        {gardens.length > 1 && <label className={`${styles.gardenChoice} text-sm font-bold`}>
          Garden
          <select className="seasonal-input min-h-11 min-w-0 max-w-full rounded-lg border p-2" value={selected?.id ?? ""} onChange={event => setGardenChoice(event.target.value)}>
            {gardens.map(item => <option key={item.id} value={item.id}>{item.name} · {item.year}</option>)}
          </select>
        </label>}
      </div>
      {rows.length ? <>
        <p className="seasonal-muted mt-2 text-xs">{frostNote}</p>
        <ul className={styles.key} aria-label="Timeline legend">
          <li><i className={styles.plant} aria-hidden="true">◆</i> Plant</li>
          <li><i className={styles.grow} aria-hidden="true">●</i> Grow</li>
          <li><i className={styles.harvest} aria-hidden="true">✦</i> First harvest</li>
        </ul>
        <ul className={styles.list} aria-label="Crops in this garden">
          {rows.map(row => <CropRow key={row.key} row={row} year={year} />)}
        </ul>
        <details className="mt-4 border-t border-[var(--border)] pt-3 text-sm">
          <summary className="cursor-pointer font-semibold">How dates are estimated</summary>
          <p className="seasonal-muted mt-2 max-w-2xl leading-6">Saved planting dates take priority. Otherwise, supported planned crops use the matching local growing window saved in Beginner’s Guide or the frost dates under Planning overview &amp; frost dates. Custom Calendar dates take precedence. First-harvest estimates assume outdoor transplanting or direct sowing, depending on the crop; weather, variety and when you started seeds can change the timing. Follow your packet or plant tag. Indoor crops and crops without timing guidance may not have an estimate.</p>
          <a className="seasonal-link mt-2 inline-block underline" href="https://extension.umn.edu/vegetable-growing-guides-farmers/crop-and-field-planning-tools-vegetable-farmers">Extension growing guidance</a>
        </details>
      </> : <>
        <p className="seasonal-muted mt-4 text-sm">{selected ? "There are no plants in this garden’s growing season yet. Add plants to a growing space in My Gardens to see them here." : "Create a garden and add a plant to a growing space to see it here."}</p>
        {(!selected || selected.id === garden?.id) && <button type="button" className="seasonal-outline mt-3 min-h-11 rounded-xl border px-4" onClick={onAddPlant}>{selected ? "Add a plant" : "Create a garden"}</button>}
      </>}
    </section>
  );
}
