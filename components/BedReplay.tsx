'use client';
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';
import GardenArtworkCrop from '@/components/GardenArtworkCrop';
import {cropBed,type IllustratedBed} from '@/lib/illustrated-garden';
import {gardenMonths,monthLabel,type GardenMonth} from '@/lib/garden-progression';
import LayoutPlantArt from '@/components/LayoutPlantArt';
import {bedReplayAt,plantHasReplayYear,replayMonths,sampleReplayPlants,replaySeedlingArt,replaySuccession,replayHarvestPlanning,warmingGuide,fallGuide,pansyGuide,northernPlantingGuide,type ReplayRegion,type ReplayPlant} from '@/lib/bed-replay';
import type {Entry} from '@/lib/garden';
import SeasonMemory from '@/components/SeasonMemory';
import type {MemoryPhoto,SeasonPin} from '@/lib/season-memory';
import type {PlantTiming} from '@/lib/harvest-bloom';
import styles from './BedReplay.module.css';
const fmt=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
function day(value:string){return fmt.format(new Date(value+'T00:00:00Z'));}
type Props={onCard?:boolean;mapInline?:boolean;bed:string;year:number;plants:readonly ReplayPlant[];entries?:readonly Entry[];frost?:string|null;fallFrost?:string|null;region?:ReplayRegion;sample?:boolean;replayMonth?:number; replayYear?:number; crossYear?:boolean; artwork?:IllustratedBed; onReplayDate?:(date:GardenMonth)=>void;onReplayMonth?:(month:number)=>void;onEditSavedDates?:(id:string)=>void;memory?:(month:number,canvas:ReactNode)=>ReactNode};
export default function BedReplay(props:Props) {
  const today=new Date();
  const [localYear,setYear]=useState(props.year);
  const selectedYear=props.replayYear??localYear;
  const [localMonth,setLocalMonth]=useState(props.sample ? 8 : today.getFullYear()!==props.year ? 6 : today.getMonth()+1);
  const month=props.replayMonth ?? localMonth;
  const setMonth=props.onReplayDate?(m:number)=>props.onReplayDate?.({year:selectedYear,month:m}):props.onReplayMonth ?? setLocalMonth;
  const dates=props.crossYear?gardenMonths(props.year):undefined;
  const yearPicker=useId();
  const selectRef=useRef<HTMLSelectElement>(null);
  const restoreYearFocus=useRef(false);
  useEffect(()=>{
    if(restoreYearFocus.current) {
      selectRef.current?.focus();
      restoreYearFocus.current=false;
    }
  },[selectedYear]);
  const sameYear=selectedYear===props.year;
  const years=[props.year-1,props.year,props.year+1];
  return <ReplayYear key={dates?props.year:selectedYear} {...props} year={selectedYear}
    plants={sameYear ? props.plants : props.plants.filter(plant=>plantHasReplayYear(plant,selectedYear,props.entries))}
    memory={sameYear ? props.memory : undefined} dates={dates} month={month} setMonth={setMonth} otherYear={!sameYear}
    controls={<label className={styles.year} htmlFor={yearPicker}>Replay year
      <select id={yearPicker} ref={selectRef} value={selectedYear} onChange={event=>{restoreYearFocus.current=true;const y=Number(event.target.value);const m=dates&&y===props.year-1?Math.max(10,month):month;if(props.onReplayDate)props.onReplayDate({year:y,month:m});else setYear(y);}}>
        {(dates?years.slice(0,2):years).map(year=><option key={year} value={year}>{year}</option>)}
      </select></label>}/>;
}
type YearProps=Props & {month:number;setMonth:(month:number)=>void;otherYear:boolean;controls:ReactNode;dates?:GardenMonth[]};
function ReplayYear({bed,year,plants,entries=[],frost,fallFrost,region,sample=false,onCard=false,mapInline=false,onEditSavedDates,memory,month,setMonth,otherYear,controls,artwork,dates,onReplayDate}:YearProps) {
  const name=useId(),slider=useId();
  const [sowDates,setSowDates]=useState<Record<string,string>>({});
  const [edits,setEdits]=useState<Record<string,{start?:string;end?:string}>>({});
  const [clearDates,setClearDates]=useState<Record<string,string>>({});
  const [openGap,setOpenGap]=useState<string>();
  const picker=useRef<HTMLDivElement>(null);
  const [showMemory,setShowMemory]=useState(false);
  useEffect(()=>{ if (openGap) picker.current?.focus(); },[openGap]);
  const [picks,setPicks]=useState<Record<string,{row:PlantTiming;from:string;end:string;first?:string;last?:string;method?:string}>>({});
  function removePick(id:string) {
    setPicks(prev=>Object.fromEntries(Object.entries(prev).filter(([key])=>key!==id)));
  }
  const state=plants.map(p=>({p,result:bedReplayAt(p,year,month,frost,entries,edits[p.id])}));
  const planningFor=(result:ReturnType<typeof bedReplayAt>)=>replayHarvestPlanning(result,year,month);
  const gaps=state.filter(({result})=>result.label==='Open spot').length;
  const monthName=replayMonths[month-1];
  const compact=new Set(plants.map(p=>p.name.trim().toLowerCase())).size===1;
  const representative=artwork&&compact&&state.length&&state.every(({p,result})=>cropBed(p.name,artwork)===artwork&&result.art==='mature'&&!['young','cool','waiting','finished'].includes(result.stage));
  const canvas = representative&&artwork
    ? <GardenArtworkCrop bed={artwork} className={styles.sharedArtwork}/>
    : <div className={styles.canvas} aria-hidden="true">
    {state.slice(0,12).map(({p,result}) => {
      const open = result.label === 'Open spot';
      const seed = result.timing && replaySeedlingArt[result.timing.id];
      const young = result.art==='seedling' || result.stage==='waiting' || result.stage==='cool';
      return <div key={p.id} className={styles.canvasCrop} data-open={open} data-quiet={young}>
        {!open && result.art!=='hidden' && <div className={styles.canvasArt}>
          {[0,1,2].slice(0,Math.min(p.quantity,3)).map(copy=><span key={copy}>
            {young && seed ?
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={'/art/harvest-watercolor/'+seed+'.webp'} alt="" width="90" height="90"/> :
              <LayoutPlantArt plant={{name:p.name,...result.timing?.art}}/>}
          </span>)}
        </div>}
        <strong>{open ? 'Open spot' : p.name}</strong>
        <small>{open && result.end ? 'Cleared '+day(result.end) : open ? p.name : result.label}</small>
      </div>;
    })}
    {!state.length && <p>No plant groups to show for this year.</p>}
    {state.length>12 && <p>More plant groups in the list below.</p>}
  </div>;
  return <section className={styles.replay} data-compact={compact} data-card={onCard||undefined}
    aria-labelledby={onCard?undefined:name} aria-label={onCard?'Bed Replay preview for '+bed:undefined}>
    <header className={styles.head}>
      <div className={styles.title}>{!onCard&&<p className={styles.kicker}>SEASON-TO-SEASON MEMORY</p>}<h3 id={name}>Bed replay</h3>
        {!onCard&&<p>{bed} · {sample ? 'Sample garden' : 'Read-only planning view'}</p>}
      </div>
      {controls}
      <div className={styles.scrub}>
        <label htmlFor={slider}><b>{monthName} {year}</b><span>{frost ? `Spring frost reference: ${day(year+'-'+frost)}` : 'No spring frost estimate set'}{fallFrost ? ` · Fall frost reference: ${day(year+'-'+fallFrost)}` : ''}</span></label>
        {dates&&onReplayDate?<input id={slider} type="range" min={0} max={dates.length-1} step={1}
          value={Math.max(0,dates.findIndex(d=>d.year===year&&d.month===month))}
          aria-label="Replay month" aria-valuetext={monthLabel({year,month})} onChange={e=>onReplayDate(dates[Number(e.target.value)])}/>:
        <input id={slider} type="range" min="1" max="12" step="1" value={month} aria-label="Replay month" aria-valuetext={monthName} onChange={e=>setMonth(Number(e.target.value))}/>}
        <div className={styles.months} role="group" aria-label="Jump to month">{replayMonths.map((label,i)=>dates&&year===dates[0].year&&i<9?null:<button key={label} type="button" aria-label={onCard?label+' '+year:label} aria-pressed={month===i+1} onClick={()=>setMonth(i+1)}>{label.slice(0,3)}</button>)}</div>
      </div>
    </header>
    {otherYear && <p className={styles.source}>Viewing another year doesn’t change your saved bed. Photo pins and drafts stay in the garden’s original year.</p>}
    {!onCard&&(memory ? memory(month,canvas) : <div className={styles.standaloneCanvas}>{canvas}</div>)}
    {mapInline&&!showMemory&&<div className={styles.mapCanvas}>{canvas}</div>}
    <h4 className={styles.detailsHeading}>Plant timeline &amp; next crops</h4>
    <p className={styles.caption} role="status">{monthName} view · {gaps ? `${gaps} potential open ${gaps===1?'spot':'spots'}` : 'No dated openings shown'}</p>
    {state.length ? <ul className={styles.bed} aria-label="Plant groups in this bed">
      {state.map(({p,result})=>{
        const planning=planningFor(result);
      const gap=((result.label==='Open spot' || result.label==='Finishing this month') && result.end) ||
        (planning && (clearDates[p.id] ?? planning.exampleClear));
        const pick=picks[p.id];
        const chosen=gap && pick?.end===gap ? pick : undefined;
        const pansy=chosen?.row.id==='pansies';
        const sowMonth=chosen ? Number(chosen.from.slice(5,7)) : 0;
        const nextStage=chosen?.first ? month<sowMonth ? 'Planned'
          : month<Number(chosen.first.slice(5,7)) ? 'Growing'
          : chosen.last && month>Number(chosen.last.slice(5,7)) ? 'Past first harvest estimate' : 'First harvest window'
          : 'When weather cools';
        const seed=result.timing && replaySeedlingArt[result.timing.id];
        // A muted botanical portrait is an identifier, not an observation of growth.
        const earlyPortrait=result.stage==='waiting'||result.stage==='cool'||(result.art==='seedling'&&!seed);
        const artStage=earlyPortrait && (seed||result.timing?.art) ? 'portrait' : result.art;
        const gapId=`${slider}-gap-${p.id}`;
        return <li key={p.id} data-replay-stage={result.stage} className={styles.zone}>
          <div className={styles.crop}><div><h4>{p.name}{p.variety ? ' · '+p.variety : ''}</h4><p>{p.quantity} {p.quantity===1?'plant':'plants'}</p></div>
            {result.timing && (seed||result.timing.art) && <div className={styles.art} data-art-stage={artStage} aria-hidden="true">
              {seed && <span className={styles.seedArt}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={'/art/harvest-watercolor/'+seed+'.webp'} alt="" width="90" height="90"/>
              </span>}
              {result.timing.art && <span className={styles.matureArt} data-show-portrait={!seed}><LayoutPlantArt plant={{name:p.name,...result.timing.art}}/></span>}
            </div>}
          </div>
          <strong className={styles.stage}>{result.label}</strong>
          <p className={styles.source}>{result.caption}</p>
          {result.stage==='cool' && <a className={styles.reference} href={warmingGuide}>Soil warmth guide</a>}
          {planning && <div className={styles.harvestPlan}>
            <span>{planning.upcoming?'HARVEST COMING UP':'PLAN AFTER HARVEST'}</span>
            <strong>{planning.upcoming ? `${p.name} harvest expected in ${replayMonths[Number(planning.first.slice(5,7))-1]}` : `Estimated harvest: ${day(planning.first)}–${day(planning.last)}`}</strong>
            <p>See what could grow in this spot once you clear it.</p>
          </div>}
          {(gap || planning) && <div className={styles.succession}>
            {chosen && <div className={styles.replacement} aria-live="polite">
              <span>Next crop preview · {nextStage}</span><strong>{pansy ? 'Fall pansies' : chosen.row.name}</strong>
              <p>{chosen.first && chosen.last ? `${chosen.method || 'Sow'} ${day(chosen.from)} · First harvest ${day(chosen.first)}–${day(chosen.last)}` : 'Use flowering starts once summer heat breaks.'}</p>
              <button type="button" onClick={()=>removePick(p.id)}>Remove preview</button>
            </div>}
            <button type="button" className={styles.fill} aria-expanded={openGap===p.id} aria-controls={openGap===p.id ? gapId : undefined} onClick={()=>setOpenGap(openGap===p.id ? undefined : p.id)}>{openGap===p.id ? 'Close crop choices' : chosen ? 'Change preview crop' : planning ? 'Plan what grows next' : '+ Fill this gap'}</button>

          </div>}
          {!sample && onEditSavedDates && <button type="button" className={styles.savedDateLink} onClick={()=>onEditSavedDates(p.id)}>Edit saved dates<span className="sr-only">{' for '+p.name}</span></button>}
          {!sample&&<details className={styles.dates}><summary>Preview dates</summary>
            <p>Edits here never change your saved bed or Calendar.</p>
            <label>Start in bed<input type="date" min={year+'-01-01'} max={year+'-12-31'} value={edits[p.id]?.start || ''} onChange={e=>{const value=e.target.value;setEdits(prev=>({...prev,[p.id]:{...prev[p.id],start:value}}));}}/></label>
            <label>Finish or clear<input type="date" min={year+'-01-01'} max={year+'-12-31'} value={edits[p.id]?.end || ''} onChange={e=>{const value=e.target.value;setEdits(prev=>({...prev,[p.id]:{...prev[p.id],end:value}}));}}/></label>
          </details>}
        </li>
      })}
    </ul>:<p className={styles.empty}>{otherYear ? 'No saved planting dates or crops carrying over into this year.' : onCard ? 'Add a plant to start this bed’s replay.' : <>No plants in this bed yet. Add a plant in the Plants tab, or <Link href="/season-replay-preview">try the sample replay</Link>.</>}</p>}
    {state.map(({p,result})=>{
      const planning=planningFor(result);
      const gap=((result.label==='Open spot' || result.label==='Finishing this month') && result.end) ||
        (planning && (clearDates[p.id] ?? planning.exampleClear));
      if (openGap!==p.id || (!gap && !planning)) return null;
      const options=gap ? replaySuccession(year,month,gap,fallFrost,region,sowDates[p.id]) : undefined;
      const rank=(id:string)=>id==='broccoli'?0:id==='lettuce'?1:2;
      const crops=planning && result.timing?.id==='garlic' ? options?.crops.slice().sort((a,b)=>rank(a.row.id)-rank(b.row.id)) : options?.crops;
      const chosen=picks[p.id];
      const pansy=chosen?.row.id==='pansies';
      const gapId=`${slider}-gap-${p.id}`;
      return <div className={styles.cropPicker} id={gapId} key={p.id} ref={picker} tabIndex={-1} role="region" aria-label="Succession crop choices"><h4>What can follow {p.name.toLowerCase()}?</h4>
              {planning && <><p className={styles.source}>This spot isn’t marked empty. Try a clearing date to see what could fit. Nothing saves to your bed or Calendar.</p>
                <label className={styles.dateField}>If you clear this spot on <input type="date" value={gap || ''} min={year+'-01-01'} max={year+'-12-31'} onChange={e=>{const value=e.target.value;setClearDates(prev=>({...prev,[p.id]:value}));setSowDates(prev=>({...prev,[p.id]:''}));removePick(p.id);}}/></label>
              </>}
              {options && gap ? <>
                <label className={styles.dateField}>Plant next on <input type="date" value={options.from} min={options.earliest} max={year+'-12-31'} onChange={e=>setSowDates(prev=>({...prev,[p.id]:e.target.value}))}/></label>
                {region && <p className={styles.source}>Uses the <a className={styles.reference} href={northernPlantingGuide}>Northern Illinois planting windows</a>. {options.from.slice(5)>'08-14' ? 'The usual bush bean and broccoli windows have passed.' : options.from.slice(5)>'07-30' ? 'The usual broccoli transplant window has passed.' : ''}</p>}
                <p className={styles.source}>{options.days>0 ? `${options.days} days from ${day(options.from)} to estimated fall frost.` : 'The estimated fall frost has passed.'}</p>
                {crops?.length ? <div className={styles.choices} role="group" aria-label="Crops that fit before frost">{crops.map(c=><button key={c.row.id} type="button" aria-pressed={chosen?.row.id===c.row.id && chosen.end===gap && chosen.from===options.from} onClick={()=>setPicks(prev=>({...prev,[p.id]:{...c,from:options.from,end:gap}}))}><b>{c.row.name}</b><span>{c.method==='Transplant' ? 'From transplant · ' : ''}{c.row.duration}{c.margin<10 ? ' · tight window' : ''}</span></button>)}</div> : <p className={styles.source}>No timed picks fit before frost.</p>}
                {options.pansy && <div className={styles.choices}><button type="button" aria-pressed={pansy && chosen?.end===gap} onClick={()=>setPicks(prev=>({...prev,[p.id]:{row:options.pansy!,from:options.from,end:gap}}))}><b>Fall pansies</b><span>Flowering starts · not from seed</span></button><a className={styles.reference} href={pansyGuide}>Pansy planting guide</a></div>}
                <p className={styles.source}>From Harvest and Bloom Timeline. Cool weather can slow growth; check your packet and forecast. <a className={styles.reference} href={fallGuide}>Fall planting guide</a></p>
              </> : <p className={styles.source}>{gap ? 'Set a first fall frost estimate in Calendar or your growing location to see what fits.' : 'Choose an example clearing date to see what fits.'}</p>}
            </div>
    })}
    {onCard&&memory&&<div className={styles.cardMemory}>
      <button type="button" aria-expanded={showMemory} onClick={()=>setShowMemory(value=>!value)}>{showMemory?'Hide photos & blueprint':'Photos & next year’s blueprint'}</button>
      {showMemory&&memory(month,canvas)}
    </div>}
    <p className={styles.foot}>{onCard ? 'Timing is estimated. Crop previews don’t change your saved bed.' : 'Plant groups are shown in list order, not at measured positions. Timing is estimated from bed planting dates or sourced frost-based windows. Only a dated finish can show an open spot. Crop picks are previews and don’t save.'}</p>
  </section>;
}
const examplePlants=[
 ...sampleReplayPlants.map(p=>({...p,spacing:12})),
 {id:'garlic',name:'Garlic',variety:'Music',quantity:6,spacing:6,planted:'2026-10-17',seasonYear:2027,status:'Growing' as const,cleared:'2027-07-18'},
];
const examplePhotos:MemoryPhoto[]=[
 {id:'dahlia-photo',name:'Dahlias opening',date:'2027-08-04',src:'/email/dahlia.jpg'},
 {id:'pepper-photo',name:'Peppers filling out',date:'2027-08-11',src:'/email/pepper.jpg'},
 {id:'peas-photo',name:'Snap peas in early summer',date:'2027-06-10',src:'/email/peas.jpg'},
 {id:'tomato-photo',name:'August tomato harvest',date:'2027-08-13',src:'/email/tomato.jpg'},
 {id:'zinnia-photo',name:'Zinnias in bloom',date:'2027-08-07',src:'/email/zinnia.jpg'},
 {id:'garlic-photo',name:'July garlic harvest',date:'2027-07-18',src:'/email/garlic.jpg'},
];
const examplePins:SeasonPin[]=[
 {id:'tomato',photo:'tomato-photo',plantId:'tomato',outcome:'Thrived',date:'2027-08-13',x:.26,y:.3},
 {id:'zinnia',photo:'zinnia-photo',plantId:'zinnia',outcome:'Save seeds',date:'2027-08-07',x:.71,y:.56},
];
export function SampleBedReplay() {
  const [pins,setPins]=useState(examplePins);
  return <BedReplay bed="Patio bed · 8 × 4 ft" year={2027} plants={examplePlants} frost="05-15" fallFrost="10-19" region="northern-il" sample
    memory={(month,canvas)=><SeasonMemory canvas={canvas} bed="Patio bed" year={2027} plants={examplePlants} pins={pins} month={month} dimensions={{length_feet:8,width_feet:4,diameter_inches:null}} example={examplePhotos} onPins={async next=>{setPins(next);return true;}}/>}/>;
}
