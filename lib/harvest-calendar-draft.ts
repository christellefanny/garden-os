import {plantTimingRows, type PlantTiming} from './harvest-bloom.ts';
import {timelineStart} from './harvest-timeline.ts';
const actions = ['indoors', 'outdoors', 'first', 'check'] as const;
export type TimelineAction = (typeof actions)[number];
export type CalendarTaskDraft = {title:string; date:string; notes:string};
export function timelineActionTitle(row:PlantTiming,action:TimelineAction) {
  if (action==='indoors') return timelineStart(row).indoor ? 'Start indoors' : undefined;
  if (action==='outdoors') return timelineStart(row).label;
  if (action==='first') return /^First (harvest|bloom)$/.test(row.event) ? 'Check for '+row.event.toLowerCase() : undefined;
  return 'Check plant progress';
}
export function timelineCalendarHref(id:string,stage:TimelineAction,date:string) {
  return '/?'+new URLSearchParams({view:'calendar',timelinePlant:id,timelineStage:stage,...(date?{timelineDate:date}:{})});
}
export function readTimelineCalendarDraft(params:URLSearchParams):CalendarTaskDraft|undefined {
  if (params.get('view')!=='calendar') return;
  const id = params.get('timelinePlant');
  const action = actions.find(value=>value===params.get('timelineStage'));
  const row = id && plantTimingRows.find(item=>item.id===id);
  if (!row || !action) return;
  const title=timelineActionTitle(row,action);
  const date=params.get('timelineDate') || '';
  if (date) {
    if (!/^[2-9]\d{3}-\d{2}-\d{2}$/.test(date)) return;
    const parsed=new Date(date+'T00:00:00Z');
    if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0,10)!==date) return;
  }
  if (!title) return;
  return {title:title+': '+row.name,date,notes:'From the Harvest and Bloom Timeline. Adjust the date for your garden and growing conditions.'};
}
