import type { CSSProperties } from 'react';
import HarvestCalendarAction from '@/components/HarvestCalendarAction';
import { dateRange, plantingTimeline, shortDate } from '@/lib/harvest-timeline';
import { timingDateInput, type PlantTiming } from '@/lib/harvest-bloom';
import styles from './HarvestBloom.module.css';

type Props = { row:PlantTiming; date:string; frost?:string|null };
const trackVars = (start:number, finish:number, span:number, cold:number):CSSProperties => ({
  '--plant-start':start+'%', '--finish-start':finish+'%', '--finish-span':span+'%', '--frost-end':cold+'%',
} as CSSProperties);

export default function HarvestTimelineTrack({row,date,frost}:Props) {
  const {start,startNote,indoorSource,dated} = plantingTimeline(row,date,frost);
  const hasDuration = Boolean(timingDateInput(row));
  const result = row.event === 'First bloom' ? 'First bloom' : 'First harvest';
  return <div className={styles.timeline}>
    {dated ? <>
      <div className={styles.axisCaption}><span>{dated.suggested ? 'Spring planning estimate' : 'Your date estimate'} · {dated.year}</span>{dated.frost && <span><i/> Last frost {shortDate(dated.frost)}</span>}</div>
      <div className={styles.axis} aria-hidden="true">
        {dated.ticks.map(tick=><span key={tick.at} style={{left:tick.at+'%'}}>{tick.label}</span>)}
      </div>
      <div className={styles.progress} style={trackVars(dated.percent(dated.plantFrom),dated.percent(dated.first),
        dated.percent(dated.last)-dated.percent(dated.first),dated.frost ? dated.percent(dated.frost) : 0)} aria-hidden="true">
        {dated.frost && <span className={styles.coldShade}/>}
        {dated.frost && <span className={styles.coldLabel}>Frost risk</span>}
        <span className={styles.plantingStage}>{start.label==='Transplant outdoors' ? 'Transplant' : 'Sow'}</span>
        <span className={row.event==='First bloom' ? styles.finishBloom : styles.finishHarvest}>{row.event==='First bloom' ? 'Bloom' : 'Harvest'}</span>
        {dated.frost&&<i className={styles.frostMark} style={{left:dated.percent(dated.frost)+'%'}}/>}
      </div>
      <div className={styles.milestones}>
        {dated.indoors&&<span><i className={styles.indoorDot}/><b>Start indoors</b> {dateRange(dated.indoors.from,dated.indoors.to)}</span>}
        <span><i className={styles.outdoorDot}/><b>{start.label}</b> {dateRange(dated.plantFrom,dated.plantTo)}</span>
        <span><i className={row.event==='First bloom' ? styles.bloomDot : styles.harvestDot}/><b>{result}</b> {dateRange(dated.first,dated.last)}</span>
      </div>
    </> : hasDuration ? <>
      <div className={styles.axisCaption}><span>{start.label}</span><span>{result}</span></div>
      <div className={styles.progress} aria-hidden="true" style={trackVars(0,71,29,0)}>
        <span className={styles.plantingStage}>{start.label==='Transplant outdoors' ? 'Transplant' : 'Sow'}</span>
        <span className={row.event==='First bloom' ? styles.finishBloom : styles.finishHarvest}>{row.event==='First bloom' ? 'Bloom' : 'Harvest'}</span>
      </div>
    </> : null}
    {start.indoor && <p className={styles.startHint}><b>{dated?.indoors ? 'Indoor timing:' : 'Start indoors'}</b>{startNote ? <> · {startNote}</> : null}{indoorSource ? <> · <a href={indoorSource.url}>{row.id==='amish-paste' ? 'Seed packet' : 'Extension guide'}</a></> : null}</p>}
    {dated?.suggested && <p className={styles.startHint}>Wait until conditions are warm enough to transplant. Enter your own date below to adjust the estimate.</p>}
    <HarvestCalendarAction row={row} dated={dated} />
  </div>;
}
