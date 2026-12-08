'use client';
import {useId} from 'react';
import {gardenMonths,monthLabel,type GardenMonth} from '@/lib/garden-progression';
import styles from './GardenProgression.module.css';

export default function GardenProgression({year,date,onDate}:{year:number;date:GardenMonth;onDate:(date:GardenMonth)=>void}){
 const id=useId(),months=gardenMonths(year),index=months.findIndex(m=>m.year===date.year&&m.month===date.month);
 return <div className={styles.bar}>
  <div><label htmlFor={id}>Season-to-season</label><output htmlFor={id}>{monthLabel(date)}</output></div>
  <input id={id} type="range" min={0} max={months.length-1} step={1} value={Math.max(0,index)} aria-valuetext={monthLabel(date)} onChange={e=>onDate(months[Number(e.target.value)])}/>
  <div className={styles.stops} aria-label="Jump to a garden month">{[0,3,7,9,14].map(i=><button type="button" key={i} aria-pressed={index===i} onClick={()=>onDate(months[i])}>{monthLabel(months[i]).slice(0,3)} {months[i].year}</button>)}</div>
 </div>;
}
