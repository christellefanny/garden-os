'use client';
import {useState} from 'react';
import type {PlantTiming} from '@/lib/harvest-bloom';
import {dateKey, plantingTimeline} from '@/lib/harvest-timeline';
import {timelineActionTitle,timelineCalendarHref,type TimelineAction} from '@/lib/harvest-calendar-draft';
import Dialog from '@/components/ui/Dialog';
import styles from './HarvestBloom.module.css';
export default function HarvestCalendarAction({row,dated}:{row:PlantTiming;dated:ReturnType<typeof plantingTimeline>['dated']}) {
  const [open,setOpen]=useState(false);
  const [stage,setStage]=useState<TimelineAction>('outdoors');
  function optionDates(action:TimelineAction) {
    if (action==='indoors') return dated?.indoors?.from;
    if (action==='outdoors') return dated?.plantFrom;
    if (action==='first') return dated?.first;
  }
  const actions:TimelineAction[]=dated ? ['indoors','outdoors','first'] : ['indoors','outdoors','check'];
  const target = optionDates(stage);
  return <div className={styles.calendarAction}>
    <button type="button" className={styles.calendarButton} aria-haspopup="dialog" onClick={()=>{setStage('outdoors');setOpen(true);}}><span aria-hidden="true">＋</span> Add to Calendar</button>
    {open && <Dialog title={'Add to Calendar: '+row.name} onClose={()=>setOpen(false)}>
      <p className="text-sm">Choose a milestone. You can change the date and set an optional reminder before saving.</p>
      <label className="mt-4 block font-semibold text-sm">Milestone
        <select className="seasonal-input mt-2 block w-full rounded-lg border p-2" value={stage} onChange={e=>setStage(e.target.value as TimelineAction)}>
          {actions.map(action=>{const label=timelineActionTitle(row,action);return label ? <option value={action} key={action}>{label}</option> : null;})}
        </select>
      </label>
      <a className="seasonal-button mt-4 inline-flex min-h-11 items-center rounded-lg px-4" href={timelineCalendarHref(row.id,stage,target ? dateKey(target) : '')}>Continue to Calendar</a>
    </Dialog>}
  </div>;
}
