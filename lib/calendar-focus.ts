import { shiftDay, type GrowingTask, type CalendarOptions } from './growing-calendar.ts';
import { readDetails, type Space } from './garden.ts';

type CalendarRecordState = Pick<CalendarOptions, "reminders" | "tasks">;

export function savedCalendarTaskIds(options: CalendarRecordState) {
  return new Set([
    ...(options.reminders ?? []).filter(item => !options.tasks[item.id]?.hidden).map(item => item.id),
    ...Object.entries(options.tasks).filter(([, state]) => state.saved && !state.hidden).map(([id]) => id),
  ]);
}

export function weeklyChecklist(tasks: GrowingTask[], today: string, end: string) {
  return [...new Map(tasks.filter(t => t.date >= today && t.date <= end).map(t => [t.id, t])).values()]
    .sort((a, b) => Number(Boolean(a.status)) - Number(Boolean(b.status)) || a.date.localeCompare(b.date) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function taskSpaceNames(task: GrowingTask, spaces: readonly Space[]) {
  if (!task.plantIds?.length) return [];
  const matched = new Set(task.plantIds);
  return [...new Set(spaces.filter(space => {
    try {
      const details = readDetails(space.notes);
      return !details.archived && details.plants.some(plant => plant.status !== 'Finished' && plant.vaultPlantId && matched.has(plant.vaultPlantId));
    } catch { return false; } // Incompatible legacy records cannot establish a link.
  }).map(space => space.name))];
}

export function snoozeCalendarTask(task: GrowingTask, today: string, options: CalendarRecordState) {
  const date = shiftDay(task.date < today ? today : task.date, 7);
  const deadline = options.tasks[task.id]?.dueDate;
  if (task.status || (deadline && deadline < date) || !/^\d{4}-/.test(date)) return null;
  return date;
}

export function calendarFocus(tasks: GrowingTask[], today: string, end: string, options: CalendarRecordState) {
  const saved = savedCalendarTaskIds(options);
  const pending = [...new Map(tasks.filter(t => !t.status).map(t => [t.id, t])).values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return {
    today: pending.filter(t => t.date === today),
    upcoming: pending.filter(t => t.date > today && t.date <= end),
    // Earlier suggestions were never commitments. Keep actual reminders and saved work visible.
    review: pending.filter(t => t.date < today && saved.has(t.id)),
  };
}
export function taskTiming(task: GrowingTask, options: CalendarOptions) {
  const saved = options.tasks[task.id];
  return {
    deadline: saved?.dueDate || '',
    duration: saved?.minutes && Number.isFinite(saved.minutes) && saved.minutes > 0
      ? `About ${saved.minutes} minutes (your estimate)` : 'Not estimated yet',
  };
}
