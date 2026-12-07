import type { CSSProperties } from 'react';
import HarvestCalendarAction from '@/components/HarvestCalendarAction';
import { dateRange, plantingTimeline, shortDate, timelineStages } from '@/lib/harvest-timeline';
import { timingDateInput, type PlantTiming } from '@/lib/harvest-bloom';
import styles from './HarvestBloom.module.css';

type Props = { row:PlantTiming; date:string; frost?:string|null };
const trackVars = (start:number, finish:number, span:number, cold:number):CSSProperties => ({
  '--plant-start':start+'%', '--finish-start':finish+'%', '--finish-span':span+'%', '--frost-end':cold+'%',
} as CSSProperties);

export default function HarvestTimelineTrack({row,date,frost}:Props) {
  const {start,startNote,indoorSource,dated,seedWindows} = plantingTimeline(row,date,frost);
  const hasDuration = Boolean(timingDateInput(row));
  const stages = timelineStages(row);
  const finish = stages.kind==='bloom' ? styles.finishBloom
    : stages.kind==='harvest' ? styles.finishHarvest : styles.finishFoliage;
  const mode = dated ? 'dated' : hasDuration ? 'relative' : stages.hasSeason ? 'seasonal' : 'stages';
  const result = row.event === 'First bloom' ? 'First bloom' : 'First harvest';
  return <div className={styles.timeline}>
    {dated ? <>
      <div className={styles.axisCaption}><span>{dated.suggested ? 'Spring planning estimate' : 'Your date estimate'} · {dated.year}</span>{dated.frost && <span><i/> Last frost {shortDate(dated.frost)}</span>}</div>
      <div className={styles.axis} aria-hidden="true">
        {dated.ticks.map(tick=><span key={tick.at} style={{left:tick.at+'%'}}>{tick.label}</span>)}
      </div>
      <div className={styles.progress} data-timeline-mode={mode} style={trackVars(dated.percent(dated.plantFrom),dated.percent(dated.first),
        dated.percent(dated.last)-dated.percent(dated.first),dated.frost ? dated.percent(dated.frost) : 0)} aria-hidden="true">
        {dated.frostRisk && <span className={styles.coldShade}/>}
        {dated.frostRisk && <span className={styles.coldLabel}>Frost risk</span>}
        <span className={styles.plantingStage}>{stages.startLabel}</span>
        <span className={finish}>{stages.finishLabel}</span>
        {dated.frost&&<i className={styles.frostMark} style={{left:dated.percent(dated.frost)+'%'}}/>}
      </div>
      <div className={styles.milestones}>
        {dated.indoors&&<span><i className={styles.indoorDot}/><b>Start indoors</b> {dateRange(dated.indoors.from,dated.indoors.to)}</span>}
        <span><i className={styles.outdoorDot}/><b>{start.label}</b> {dateRange(dated.plantFrom,dated.plantTo)}</span>
        <span><i className={row.event==='First bloom' ? styles.bloomDot : styles.harvestDot}/><b>{result}</b> {dateRange(dated.first,dated.last)}</span>
      </div>
    </> : <>
      <div className={styles.axisCaption}>
        <span>{hasDuration ? start.label : stages.hasSeason ? 'Seasonal timing' : 'Growth stages'}</span>
        <span>{hasDuration ? result : stages.hasSeason ? row.duration : 'Not a date estimate'}</span>
      </div>
      <div className={`${styles.progress} ${!hasDuration ? styles.undatedProgress : ''}`} data-timeline-mode={mode}
        aria-label={`${stages.startLabel} to ${stages.finishLabel}`} role="img"
        style={trackVars(0,hasDuration ? 71 : 61,hasDuration ? 29 : 39,0)}>
        <span className={styles.plantingStage}>{stages.startLabel}</span>
        <span className={finish}>{stages.finishLabel}</span>
      </div>
    </>}
    {seedWindows && <div className={styles.milestones}>
      <span><i className={styles.indoorDot}/><b>Start indoors</b> {dateRange(seedWindows.indoors.from,seedWindows.indoors.to)}</span>
      <span><i className={styles.outdoorDot}/><b>Or direct sow</b> {dateRange(seedWindows.outdoors.from,seedWindows.outdoors.to)}</span>
      {row.source && <a href={row.source.url}>Seed packet</a>}
    </div>}
    {!seedWindows && start.indoor && <p className={styles.startHint}><b>{dated?.indoors ? 'Indoor timing:' : 'Start indoors'}</b>{startNote ? <> · {startNote}</> : null}{indoorSource ? <> · <a href={indoorSource.url}>{row.id==='amish-paste' ? 'Seed packet' : 'Extension guide'}</a></> : null}</p>}
    {dated?.suggested && <p className={styles.startHint}>{dated.plantingHint} {dated.plantingSource && <><a href={dated.plantingSource.url}>Planting guide</a>. </>}Enter your own date in Timing notes to adjust.</p>}
    {!dated && hasDuration && <p className={styles.startHint}>Add a planting date in Timing notes to see the calendar months.</p>}
    <HarvestCalendarAction row={row} dated={dated} />
  </div>;
}
