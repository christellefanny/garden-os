import { matchesMethod, timingDateInput, timingDateWindow, type PlantTiming } from './harvest-bloom.ts';

const day = 86400000;
export const dateKey = (date: Date) => date.toISOString().slice(0, 10);
const shift = (date: Date, days: number) => new Date(+date + days * day);
const dateLabel = new Intl.DateTimeFormat('en-US', {timeZone:'UTC',month:'short',day:'numeric'});
const monthLabel = new Intl.DateTimeFormat('en-US', {timeZone:'UTC',month:'short'});
export const shortDate = (date: Date) => dateLabel.format(date);
export function dateRange(from:Date, to:Date) {
  return +from === +to ? shortDate(from) : shortDate(from) + '–' + shortDate(to);
}
export function timelineFrost(year:number, frost?:string|null) {
  if (!frost || !/^\d{2}-\d{2}$/.test(frost)) return;
  const key = String(year).padStart(4,'0') + '-' + frost;
  const date = new Date(key+'T00:00:00Z');
  if (Number.isFinite(+date) && dateKey(date) === key) return date;
}
const validPlanYear = (now:Date, frost?:string|null) => {
  const year = now.getUTCFullYear();
  const date = timelineFrost(year, frost);
  return date && +now > +shift(date,120) ? year+1 : year;
};

export function timelineStart(row:PlantTiming) {
  const indoor = matchesMethod(row,'Start Indoors');
  const direct = matchesMethod(row,'Direct Sow');
  if (row.start === 'From transplanting outdoors') return { label:'Transplant outdoors', indoor, direct };
  if (row.start === 'From sowing outdoors') return {label:'Direct sow outdoors', indoor, direct};
  if (row.start === 'From planting seed potatoes') return {label:'Plant seed potatoes', indoor, direct};
  return {label: timingDateInput(row) ? 'Sow seeds' : 'Planting', indoor, direct};
}

export function plantingTimeline(row:PlantTiming, input:string, frost?:string|null, now=new Date()) {
  const start = timelineStart(row);
  const indoorSource = row.id === 'amish-paste' ? row.source : row.id === 'zinnias'
    ? {title:'Wisconsin Extension: starting zinnias',url:'https://hort.extension.wisc.edu/articles/zinnias/'} : undefined;
  const anchor = timelineFrost(validPlanYear(now,frost),frost);
  // The named tomato packet is the only automatic outdoor date rule here.
  // To avoid false precision, the entire planting window feeds the resulting estimate.
  const fallback = !input && row.id === 'amish-paste' && anchor
    ? {from:shift(anchor,7), to:shift(anchor,14)} : undefined;
  const early = timingDateWindow(row,input || (fallback ? dateKey(fallback.from) : ''));
  const late = fallback ? timingDateWindow(row,dateKey(fallback.to)) : early;
  const startNote = row.id === 'amish-paste' ? '4–6 weeks before transplanting'
    : row.id === 'zinnias' ? 'Optional: 4–6 weeks before planting out. The bloom estimate shown is for direct sowing.' : undefined;
  if (!early || !late) return {start,startNote,indoorSource};
  const marker = timelineFrost(early.start.getUTCFullYear(),frost);
  const indoors = row.id === 'amish-paste'
    ? {from:shift(early.start,-42), to:shift(late.start,-28)} : undefined;
  const earliest = indoors?.from ?? early.start;
  const relevantMarker = marker && +marker >= +shift(earliest,-62) && +marker <= +late.last ? marker : undefined;
  const begin = new Date(Math.min(+earliest, +(relevantMarker ?? earliest)));
  begin.setUTCDate(1);
  const final = new Date(late.last);
  final.setUTCMonth(final.getUTCMonth()+1,1);
  if (+final-+begin<60*day) final.setUTCMonth(final.getUTCMonth()+2,1);
  const percent = (d:Date) => (100*(+d-+begin))/(+final-+begin);
  const ticks = [];
  const count = (final.getUTCFullYear()-begin.getUTCFullYear())*12 + final.getUTCMonth()-begin.getUTCMonth();
  const step = Math.ceil(count/7);
  for (let i=0; i<count; i+=step) {
    const date = new Date(begin);
    date.setUTCMonth(date.getUTCMonth()+i);
    ticks.push({label:monthLabel.format(date),at:percent(date)});
  }
  return {
    start,startNote,indoorSource,
    dated:{plantFrom:early.start,plantTo:late.start,first:early.first,last:late.last,indoors,
      frost:relevantMarker,ticks,percent,year:early.start.getUTCFullYear(), suggested:Boolean(fallback)},
  };
}
