"use client";
import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import LayoutPlantArt from '@/components/LayoutPlantArt';
import { timingSearch } from '@/lib/harvest-bloom';
import styles from './HarvestBloom.module.css';

const seedlingArt: Partial<Record<string, string>> = {
  'amish-paste': 'amish-paste',
  zinnias: 'zinnias',
  'bush-beans': 'bush-beans',
  'full-size-carrots': 'full-size-carrots',
  'alaska-shasta-daisy': 'alaska-shasta-daisy',
};

function ShastaDaisyArt() {
  return <svg className={styles.stageIcon} aria-hidden="true" viewBox="0 0 64 64"><path d="M31 59c4-17 5-27 2-40" fill="none" stroke="#538051" strokeWidth="2.6"/><path d="M33 49C19 51 9 41 7 33c11 1 22 3 26 16Zm2-8c10 1 19-6 22-15-11 1-18 5-22 15Z" fill="#78a462"/><g fill="#f6e5c2" stroke="#9c754d" strokeWidth="0.75">{[0,60,120,180,240,300].map(a=><ellipse key={a} cx="33" cy="11" rx="4.8" ry="8" transform={`rotate(${a} 33 20)`}/>)}</g><circle cx="33" cy="20" r="6.8" fill="#ce9c55"/></svg>;
}

export default function HarvestBloom() {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => timingSearch(query),[query]);
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/">Garden Atelier</Link><Link href="/?view=beginners-guide">Beginner’s Guide</Link></header>
    <h1>Harvest &amp; bloom</h1>
    <p className={styles.intro}>See how long each plant takes and when to start counting.</p>
    <label className={styles.search}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.9"/><path d="m15 15 5 5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/></svg>
      <input type="search" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by plant or variety" aria-label="Search by plant or variety"/>
    </label>
    <p role="status" className={styles.srOnly}>{rows.length} {rows.length === 1 ? 'plant' : 'plants'}</p>
    {rows.length ? <ul className={styles.list} aria-label="Plant timing">{rows.map(r=><li key={r.id} className={styles.row}>
      <div className={styles.seed} aria-hidden="true">{seedlingArt[r.id] && <Image
        src={`/art/seedlings/${seedlingArt[r.id]}.svg`} alt="" className={styles.stageIcon} width={64} height={64} unoptimized
      />}</div>
      <div className={styles.copy}><h2>{r.href ? <Link href={r.href}>{r.name}</Link> : r.name}</h2><p><strong>{r.event}</strong><span>{r.start}</span></p></div>
      <div className={styles.reward}>
        {r.art?.src ? <span className={styles.mature} aria-hidden="true" data-mature-art><LayoutPlantArt plant={{name:r.name,...r.art}} size="100%"/></span>
          : r.id === 'alaska-shasta-daisy' ? <span className={styles.mature} aria-hidden="true" data-mature-art><ShastaDaisyArt /></span> : null}
        <span className={styles.duration}>{r.duration}</span>
      </div>
      {(r.details || r.source) && <details className={styles.notes}><summary>Timing notes</summary>{r.details && <p>{r.details}</p>}{r.source && <a href={r.source.url}>{r.source.title}</a>}</details>}
    </li>)}</ul> : <p className={styles.empty}>No plants match your search. Try the plant name without the variety.</p>}
    <p className={styles.footer}>Timing varies by variety and growing conditions. For a named variety, follow its seed packet or plant label.</p>
  </main>;
}
