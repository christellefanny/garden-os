import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGrowingTasks, calendarDefaults, calendarTaskDetails, changedCalendarSourceYears, keepSavedCalendarTaskDetails, reminderSnapshot } from '../lib/growing-calendar.ts';
import { calendarFocus, savedCalendarTaskIds, snoozeCalendarTask, taskSpaceNames, taskTiming, weeklyChecklist } from '../lib/calendar-focus.ts';
const task = (id, date, status) => ({ id, date, status, title: 'Check soil', plant: 'Basil', detail: 'Check before watering.' });
test('focus respects rest days, completed work and a seven-day window across years', () => {
  const pending = task('next', '2027-01-01');
  const result = calendarFocus([pending, pending, task('old', '2026-12-29'), task('done', '2026-12-30', 'done'), task('skip', '2026-12-30', 'skipped'), task('later', '2027-01-06')], '2026-12-30', '2027-01-05', { tasks: { old: { saved: true } } });
  assert.equal(result.today.length, 0);
  assert.deepEqual(result.upcoming.map(t => t.id), ['next']);
  assert.deepEqual(result.review.map(t => t.id), ['old']);
});
test('timing does not invent durations or deadlines', () => {
  const t = task('saved', '2026-11-02');
  assert.deepEqual(taskTiming(t, { tasks: {} }), { deadline: '', duration: 'Not estimated yet' });
  assert.deepEqual(taskTiming(t, { tasks: { saved: { minutes: 15, dueDate: '2026-11-04' } } }), { deadline: '2026-11-04', duration: 'About 15 minutes (your estimate)' });
  assert.equal(taskTiming(t, { tasks: { saved: { minutes: -10 } } }).duration, 'Not estimated yet');
});

test('thousands of old suggestions do not crowd out reminders or scheduled work', () => {
  const generated = Array.from({ length: 3459 }, (_, n) => task(`suggestion-${n}`, '2025-05-15'));
  const tasks = [...generated, task('personal', '2026-04-01'), task('plant-reminder', '2026-06-01'), task('saved-suggestion', '2026-07-01'), task('done', '2026-07-02', 'done'), task('current-suggestion', '2026-12-31')];
  const options = { tasks: { 'saved-suggestion': { saved: true }, done: { saved: true } }, reminders: [{ id: 'personal' }, { id: 'plant-reminder' }] };
  const result = calendarFocus(tasks, '2026-12-30', '2027-01-05', options);
  assert.deepEqual(result.review.map(t => t.id), ['personal', 'plant-reminder', 'saved-suggestion']);
  assert.deepEqual(result.upcoming.map(t => t.id), ['current-suggestion']);
  assert.equal(tasks.length, 3464);
  assert.equal(options.reminders.length, 2);
});

test('only real saved work counts as first-task progress', () => {
  assert.equal(savedCalendarTaskIds({tasks:{suggested:{status:'done'}, snoozed:{date:'2027-02-04'}}}).size, 0);
  assert.deepEqual([...savedCalendarTaskIds({
    reminders:[{id:'custom|person'}, {id:'gone'}],
    tasks:{suggested:{status:'done'}, kept:{saved:true}, gone:{hidden:true}, removed:{saved:true,hidden:true}},
  })], ['custom|person','kept']);
});
test('weekly checklist contains each item once and keeps completed work available for undo', () => {
  const repeated = task('today','2027-02-01');
  const list = weeklyChecklist([repeated,repeated,task('old','2027-01-31'),task('finish','2027-02-01','done'),task('next','2027-02-06')], '2027-02-01','2027-02-07');
  assert.deepEqual(list.map(t => t.id), ['today','next','finish']);
});
test('snooze respects the explicit deadline and uses today if the task is overdue', () => {
  const old = task('old','2026-12-10');
  assert.equal(snoozeCalendarTask(old,'2026-12-29',{tasks:{}}), '2027-01-05');
  assert.equal(snoozeCalendarTask(old,'2026-12-29',{tasks:{old:{dueDate:'2027-01-01'}}}), null);
  assert.equal(snoozeCalendarTask(task('done','2027-02-01','done'),'2027-02-01',{tasks:{}}), null);
});
test('bed labels require a stable matching vault ID and omit finished or archived beds', () => {
  const space = (name, plants, archived=false) => ({ name, notes: JSON.stringify({garden_os:1,notes:"",plants,archived,entries:[]}) });
  const basil = {id:'basil-plant',vaultPlantId:'vault-basil',name:'Basil',variety:'Genovese',quantity:1,spacing:8,planted:'',status:'Planned'};
  const spaces = [space('Patio pots',[basil]),space('Flower bed',[{...basil,vaultPlantId:'other'}]),space('Archived',[basil],true),space('Old bed',[{...basil,status:'Finished'}]),space('Name only',[{...basil,vaultPlantId:undefined}]),{name:'Unsupported',notes:'{\"garden_os\":2}'}];
  assert.deepEqual(taskSpaceNames({...task('basil-task','2027-02-01'),plantIds:['vault-basil']}, spaces),['Patio pots']);
  assert.deepEqual(taskSpaceNames(task('unlinked','2027-02-01'), spaces),[]);
});

test('explicit frost edits keep visible legacy saved suggestions on their original dates', () => {
  const plant={id:'basil',name:'Basil',variety:'Genovese',category:'Herb',statuses:['Have Seeds'],year:'2027',source:'fixture',notes:''};
  const tasks=buildGrowingTasks([plant],2027);
  const later={...calendarDefaults,lastFrost:'06-15'};
  const laterIds=new Set(buildGrowingTasks([plant],2027,later).map(t=>t.id));
  const formerlyGenerated=tasks.find(t=>!laterIds.has(t.id));
  assert.ok(formerlyGenerated);
  const old={...calendarDefaults,tasks:{[formerlyGenerated.id]:{saved:true,reminderDaysBefore:null}}};
  const next=keepSavedCalendarTaskDetails([plant],old,{...old,lastFrost:later.lastFrost});
  assert.equal(old.tasks[formerlyGenerated.id].savedDetails,undefined);
  const saved=buildGrowingTasks([plant],2027,next).find(t=>t.id===formerlyGenerated.id);
  assert.equal(saved.date,formerlyGenerated.date);
  assert.equal(saved.detail,formerlyGenerated.detail);
  assert.equal(next.tasks[formerlyGenerated.id].reminderDaysBefore,null);
});

test('a saved suggestion can remain in the calendar and reminder snapshot after crossing a year',()=>{
  const taskId='2026|basil|outdoor|Stored task|2026-12-30';
  const original={...task(taskId,'2026-12-30'),title:'Stored task'};
  const options={...calendarDefaults,tasks:{[taskId]:{saved:true,savedDetails:calendarTaskDetails(original),date:'2027-01-06',reminderDaysBefore:1}}};
  assert.deepEqual(changedCalendarSourceYears(options,2027),[2026]);
  assert.deepEqual(changedCalendarSourceYears(options,2026),[]);
  assert.deepEqual(reminderSnapshot([],options,'2027-01-01').filter(t=>t.id===taskId),[{id:taskId,title:original.title,plant:original.plant,date:'2027-01-05'}]);
});
