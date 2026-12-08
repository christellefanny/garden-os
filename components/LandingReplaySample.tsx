"use client";
import Link from "next/link";
import {useState} from "react";
import styles from "./LandingProductPreview.module.css";

const snapshots = [
  {month:"April",head:"The garlic is growing again",body:"Fall-planted garlic starts growing again as the soil warms.",art:"/planting-now/garlic.webp",alt:""},
  {month:"July",head:"Garlic harvest is expected",body:"Plan the next crop without marking the bed empty. Broccoli seedlings could fit if the spot clears in time.",art:"/planting-now/garlic.webp",alt:""},
  {month:"August",head:"Leaf lettuce could follow",body:"Once the garlic is out, check what still has time to grow before fall frost.",art:"/planting-now/lettuce.webp",alt:""},
] as const;

export default function LandingReplaySample(){
  const [selected,setSelected]=useState(0);
  const active=snapshots[selected];
  return <section className={styles.replaySample} aria-labelledby="landing-replay-title">
    <div>
      <p className={styles.eyebrow}>Bed Replay · Sample garlic bed</p>
      <h3 className="seasonal-heading" id="landing-replay-title">See a garden bed change through the season</h3>
      <div className={styles.replayMonths} role="group" aria-label="Sample replay month">
        {snapshots.map((s,i)=><button type="button" key={s.month} aria-pressed={i===selected} onClick={()=>setSelected(i)}>{s.month}</button>)}
      </div>
      <div aria-live="polite" className={styles.replayText}><strong>{active.head}</strong><p>{active.body}</p></div>
      <Link className={styles.replayLink} href="/season-replay-preview">Try the sample Bed Replay <span aria-hidden="true">→</span></Link>
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className={styles.replayArt} src={active.art} alt={active.alt} width="128" height="128" loading="lazy" />
  </section>;
}
