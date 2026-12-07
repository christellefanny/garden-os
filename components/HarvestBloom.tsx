"use client";
import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import HarvestTimelineTrack from '@/components/HarvestTimelineTrack';
import LayoutPlantArt from '@/components/LayoutPlantArt';
import { timingDateEstimate, timingDateInput, timingSearch, type PlantTiming, type PlantTimingCategory, type PlantTimingMethod } from '@/lib/harvest-bloom';
import { plantingTemperatureNote } from '@/lib/harvest-temperature';
import styles from './HarvestBloom.module.css';

const seedlingArt: Partial<Record<string, string>> = {
  'amish-paste': 'amish-paste',
  zinnias: 'zinnias',
  'bush-beans': 'bush-beans',
  'full-size-carrots': 'full-size-carrots',
  'alaska-shasta-daisy': 'alaska-shasta-daisy',
};

function TemperatureNote({id}: {id:string}) {
  const note = plantingTemperatureNote(id);
  if (!note) return null;
  return <a href={note.url} className={styles.temperatureNote} title={note.source}>
    <svg aria-hidden="true" width="11" height="15" viewBox="0 0 12 16" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M4 9V3a2 2 0 1 1 4 0v6a3.3 3.3 0 1 1-4 0Z"/><path d="M6 5v6" strokeLinecap="round"/><circle cx="6" cy="12" r=".85" fill="currentColor"/></svg>
    <span>{note.label}</span>
  </a>;
}

const categories = ['All', 'Vegetables', 'Flowers', 'Herbs'] as const;
const methods = ['Direct Sow', 'Start Indoors'] as const;
function TimingDate({row, date, onChange}: {row: PlantTiming; date: string; onChange: (value: string) => void}) {
  const timing = timingDateInput(row);
  if (!timing) return null;
  const estimate = timingDateEstimate(row, date);
  return <div className={styles.calculator}>
    <label>{timing.label}<input type="date" value={date} onChange={e=>onChange(e.target.value)} /></label>
    <p role="status">{estimate ? `Estimated ${row.event.toLowerCase()}: ${estimate}` : 'Enter the date you started or plan to start.'}</p>
  </div>;
}

export default function HarvestBloom({workspaceHeader, frost}: {workspaceHeader?: ReactNode; frost?:string|null} = {}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PlantTimingCategory>();
  const [method, setMethod] = useState<PlantTimingMethod>();
  const [dates, setDates] = useState<Record<string, string>>({});
  const rows = useMemo(() => timingSearch(query, {category, method}), [query, category, method]);
  const Container = workspaceHeader ? 'section' : 'main';
  return <Container className={styles.page} data-workspace={workspaceHeader ? '' : undefined}>
    {workspaceHeader ?? <header className={styles.header}><Link href="/">Garden Atelier</Link><Link href="/?view=beginners-guide">Beginner’s Guide</Link></header>}
    <h1>Harvest and Bloom Timeline</h1>
    <p className={styles.intro}>See when to start and when to expect your first harvest or bloom. Enter a planting date for a calendar estimate.</p>
    <aside className={styles.frostNote} aria-label="Before transplanting">
      <span aria-hidden="true">ⓘ</span>
      <p><strong>The last frost date is a planning estimate.</strong> It can still be too cold to transplant warm-season plants after that date. Check the forecast, nighttime lows, and soil temperature for your plant before moving it outdoors. <a href="https://extension.illinois.edu/gardening/when-plant">Planting guidance</a></p>
    </aside>
    <div className={styles.controls}>
      <label className={styles.search}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.9"/><path d="m15 15 5 5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/></svg>
        <input type="search" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by plant or variety" aria-label="Search by plant or variety"/>
      </label>
      <div className={styles.filters} role="group" aria-label="Plant category">
        {categories.map(label => <button type="button" key={label}
          aria-pressed={label === 'All' ? !category : category === label}
          onClick={()=>setCategory(label === 'All' ? undefined : label)}>{label}</button>)}
      </div>
      <div className={styles.filters} role="group" aria-label="Starting method">
        {methods.map(label => <button type="button" key={label} aria-pressed={method === label}
          onClick={()=>setMethod(method === label ? undefined : label)}>{label}</button>)}
      </div>
    </div>
    <p role="status" className={styles.srOnly}>{rows.length} {rows.length === 1 ? 'plant' : 'plants'}</p>
    {rows.length ? <ul className={styles.list} aria-label="Plant timing">{rows.map(r=><li key={r.id} className={styles.row}>
      <div className={styles.seed} aria-hidden="true">{seedlingArt[r.id] && <Image
        src={`/art/harvest-watercolor/${seedlingArt[r.id]}.webp`} alt="" className={styles.stageIcon} width={64} height={64} unoptimized
      />}</div>
      <div className={styles.copy}><h2>{r.href ? <Link href={r.href}>{r.name}</Link> : r.name}</h2><p><strong>{r.event}</strong><span>{r.start}</span></p><TemperatureNote id={r.id} /></div>
      <div className={styles.reward}>
        {r.art?.src ? <span className={styles.mature} aria-hidden="true" data-mature-art><LayoutPlantArt plant={{name:r.name,...r.art}} size="100%"/></span>
          : r.id === 'alaska-shasta-daisy' ? <span className={styles.mature} aria-hidden="true" data-mature-art><Image src="/art/harvest-watercolor/alaska-shasta-daisy-bloom.webp" alt="" className={styles.stageIcon} width={64} height={64} unoptimized /></span> : null}
        <span className={styles.duration}>{r.duration}</span>
      </div>
      <HarvestTimelineTrack row={r} date={dates[r.id] ?? ''} frost={frost} />
      {(r.details || r.source || timingDateInput(r)) && <details className={styles.notes}>
        <summary>{timingDateInput(r) ? 'Timing notes & date estimate' : 'Timing notes'}</summary>
        <TimingDate row={r} date={dates[r.id] ?? ''} onChange={value=>setDates(current=>({...current,[r.id]:value}))} />
        {r.details && <p>{r.details}</p>}{r.source && <a href={r.source.url}>{r.source.title}</a>}
      </details>}
    </li>)}</ul> : <p className={styles.empty}>No plants match your search. {category || method ? 'Try another filter.' : 'Try the plant name without the variety.'}</p>}
    <p className={styles.footer}>Timing varies by variety and growing conditions. For a named variety, follow its seed packet or plant label.</p>
  </Container>;
}
