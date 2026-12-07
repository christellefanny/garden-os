import {timelineFrost} from './harvest-timeline.ts';
export function replayFrost(userId:string,zipFrost?:string|null, season:'spring'|'fall'='spring') {
  let stored:unknown;
  try {stored=JSON.parse(localStorage.getItem(`garden-os-calendar-${userId}`) || 'null')?.[season==='spring'?'lastFrost':'firstFrost'];} catch {}
  const usable=(v:unknown):v is string=>typeof v==='string' && Boolean(timelineFrost(2025,v));
  return usable(stored) ? stored : usable(zipFrost) ? zipFrost : undefined;
}
