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

// An undated ribbon represents order, never a countdown. Foliage rows
// describe leaf development; a missing variety estimate adds no dates.
export function timelineStages(row:PlantTiming) {
  const start = timelineStart(row);
  const foliage = /foliage|seasonal interest/i.test(row.event);
  const bloom = !foliage && /bloom|flowering/i.test(row.event);
  const harvest = /harvest/i.test(row.event);
  const startLabel = start.label === 'Transplant outdoors' ? 'Transplant'
    : /sow/i.test(start.label) ? 'Sow' : row.start.includes('cloves') ? 'Plant cloves'
    : row.start.includes('bulbs') ? 'Plant bulbs' : /established|bloom isn’t guaranteed/i.test(row.start) ? 'Establish' : 'Plant';
  const finishLabel = foliage ? (/seasonal interest/i.test(row.event) ? 'Seasonal interest' : 'Foliage')
    : bloom ? 'Bloom' : harvest ? 'Harvest' : 'Mature';
  const hasSeason = /(?:spring|summer|fall|autumn|winter)/i.test(row.duration);
  return { startLabel, finishLabel, kind: foliage ? 'foliage' : bloom ? 'bloom' : harvest ? 'harvest' : 'mature', hasSeason };
}

const beanPlan = {days:[7,14], hint:'Sow once soil reaches 65°F.', source:{title:'Bean planting guide',url:'https://www.botanicalinterests.com/blogs/learn/bean-sow-and-grow-guide/'}};
const springPlans = new Map([
  ['amish-paste',{days:[7,14],hint:'Wait until conditions are warm enough to transplant.',source:undefined}],
  ['zinnias',{days:[7,14],hint:'Direct sow once soil reaches 70°F.',source:{title:'Zinnia planting guide',url:'https://www.botanicalinterests.com/blogs/learn/zinnia-sow-and-grow-guide/'}}],
  ['bush-beans',beanPlan],['pole-beans',beanPlan],
  ['full-size-carrots',{days:[-28,-14],hint:'Direct sow once soil reaches 45°F.',source:{title:'Carrot planting guide',url:'https://www.botanicalinterests.com/blogs/learn/carrot-sow-and-grow-guide/'}}],
  ['arugula',{days:[-28,-14],hint:'Direct sow once soil reaches 40°F.',source:{title:'Arugula planting guide',url:'https://www.botanicalinterests.com/blogs/learn/arugula-sow-and-grow-guide/'}}],
  ['beet',{days:[-28,-14],hint:'Direct sow once soil reaches 45°F.',source:{title:'Beet planting guide',url:'https://www.botanicalinterests.com/blogs/learn/beet-sow-and-grow-guide'}}],
]);

export function plantingTimeline(row:PlantTiming, input:string, frost?:string|null, now=new Date()) {
  const start = timelineStart(row);
  const indoorSource = row.id === 'amish-paste' ? row.source : row.id === 'zinnias'
    ? {title:'Wisconsin Extension: starting zinnias',url:'https://hort.extension.wisc.edu/articles/zinnias/'} : undefined;
  const anchor = timelineFrost(validPlanYear(now,frost),frost);
  const plan = springPlans.get(row.id);
  const fallback = !input && plan && anchor
    ? {from:shift(anchor,plan.days[0]), to:shift(anchor,plan.days[1])} : undefined;
  const seedWindows = row.id === 'alaska-shasta-daisy' && anchor ? {
    indoors:{from:shift(anchor,-56),to:shift(anchor,-42)}, outdoors:{from:shift(anchor,-28),to:shift(anchor,-14)},
  } : undefined;
  const early = timingDateWindow(row,input || (fallback ? dateKey(fallback.from) : ''));
  const late = fallback ? timingDateWindow(row,dateKey(fallback.to)) : early;
  const startNote = row.id === 'amish-paste' ? '4–6 weeks before transplanting'
    : row.id === 'zinnias' ? 'Optional: 4–6 weeks before planting out. The bloom estimate shown is for direct sowing.' : undefined;
  if (!early || !late) return {start,startNote,indoorSource,seedWindows};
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
    start,startNote,indoorSource,seedWindows,
    dated:{plantFrom:early.start,plantTo:late.start,first:early.first,last:late.last,indoors,
      frost:relevantMarker,
      frostRisk: Boolean(relevantMarker && plan && plan.days[0]>=0 && +relevantMarker<+early.start),
      ticks,percent,year:early.start.getUTCFullYear(), suggested:Boolean(fallback), plantingHint: plan?.hint, plantingSource:plan?.source},
  };
}
