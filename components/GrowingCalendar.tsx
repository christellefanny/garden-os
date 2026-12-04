"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { VaultPlant } from "@/components/PlantVault";
import {
  buildGrowingTasks,
  calendarTaskYears,
  loadCalendarOptions,
  reminderSnapshot,
  defaultMode,
  includedByDefault,
  localDay,
  shiftDay,
  taskReminderDays,
  type GrowingTask,
  type CalendarOptions,
} from "@/lib/growing-calendar";
import { calendarFocus, taskTiming } from "@/lib/calendar-focus";
import CalendarTaskCards from "@/components/CalendarTaskCards";
import InteriorHeader, { InteriorStats } from "@/components/InteriorHeader";
import Dialog from "@/components/ui/Dialog";
import PlantReminders from "@/components/PlantReminders";
import WeeklyBriefing from "@/components/WeeklyBriefing";
import WeeklyEmail from "@/components/WeeklyEmail";
import type { Garden, Space } from "@/lib/garden";
import SeasonAtAGlance from "@/components/SeasonAtAGlance";
import BotanicalCalendar from "@/components/BotanicalCalendar";

import PhoneReminders from "@/components/PhoneReminders";
import AddTaskButton from "@/components/AddTaskButton";
function shortDate(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
  });
}

export default function GrowingCalendar({
  userId,
  location,
  garden,
  gardens,
  spaces,
  onAddPlant,
}: {
  userId: string;
  location?: string;
  garden?: Garden;
  gardens: Garden[];
  spaces: Space[];
  onAddPlant: () => void;
}) {
  const [plants] = useState<VaultPlant[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`garden-os-plant-vault-${userId}`) || "[]",
      );
    } catch {
      return [];
    }
  });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [addingReminder, setAddingReminder] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDetail, setEditDetail] = useState("");
  const [editDate, setEditDate] = useState("");
  const [selectedPlantId, setSelectedPlantId] = useState(plants[0]?.id ?? "");
  const [controlsTarget, setControlsTarget] = useState<HTMLDivElement | null>(
    null,
  );
  const headingRef = useRef<HTMLElement>(null);
  const [dayOpen, setDayOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(() =>
    localDay(),
  );
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  const [options, setOptions] = useState(() => loadCalendarOptions(userId));
  useEffect(() => {
    const refresh = () => setOptions(loadCalendarOptions(userId));
    window.addEventListener("garden-os-data-change", refresh);
    return () => window.removeEventListener("garden-os-data-change", refresh);
  }, [userId]);
  const [today] = useState(() => localDay());
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(currentYear),
    [month, setMonth] = useState(today.slice(0, 7)),
    [view, setView] = useState<"week" | "month" | "season">("week"),
    [message, setMessage] = useState("");
  const tasks = useMemo(
    () => buildGrowingTasks(plants, year, options),
    [plants, year, options],
  );
  const reminderTasks = useMemo(
    () => reminderSnapshot(plants, options, today),
    [plants, options, today],
  );
  const weeklyTasks = useMemo(
    () => [...new Set([currentYear - 1, ...calendarTaskYears(options, today)])]
      .flatMap(calendarYear => buildGrowingTasks(plants, calendarYear, options)),
    [plants, currentYear, today, options],
  );
  const focus = calendarFocus(weeklyTasks, today, shiftDay(today, 6));
  const nextStepsCount = focus.today.length + focus.upcoming.length;
  const detailTask = [...tasks, ...weeklyTasks].find(t => t.id === detailId);
  const timing = detailTask ? taskTiming(detailTask, options) : null;
  const visibleTasks = tasks.filter(task => task.date === selectedDay);
  const weekEnd = shiftDay(today, 6);
  const personalTasks = weeklyTasks.filter(task =>
    task.date <= weekEnd && (task.date >= today || !task.status) &&
    (task.id.startsWith("custom|") || options.tasks[task.id]?.saved),
  );
  const guideGroups = new Map<string, GrowingTask[]>();
  for (const task of weeklyTasks) {
    if (task.date < today || task.date > weekEnd) continue;
    if (task.status || task.id.startsWith("custom|") || options.tasks[task.id]?.saved) continue;
    const key = `${task.date}|${task.title}`;
    const group = guideGroups.get(key) ?? [];
    group.push(task);
    guideGroups.set(key, group);
  }
  const selectedVisible = visibleTasks.filter(t => selectedTaskIds.includes(t.id));
  const allSelected = visibleTasks.length > 0 && selectedVisible.length === visibleTasks.length;
  function markSelectedDone() {
    if (!selectedVisible.length) return;
    const updated = { ...options.tasks };
    for (const task of selectedVisible) updated[task.id] = { ...updated[task.id], status: "done" };
    if (save({ ...options, tasks: updated })) {
      setSelectedTaskIds([]);
      setMessage(`${selectedVisible.length} tasks marked done.`);
    }
  }
  function deleteSelectedTasks() {
    if (!selectedVisible.length) return;
    const ids = new Set(selectedVisible.map(t => t.id));
    const updated = { ...options.tasks };
    for (const task of selectedVisible) {
      if (!task.id.startsWith("custom|")) updated[task.id] = { ...updated[task.id], hidden: true };
      else delete updated[task.id];
    }
    const next = {
      ...options,
      tasks: updated,
      reminders: (options.reminders || []).filter(r => !ids.has(r.id)),
    };
    if (save(next)) {
      setSelectedTaskIds([]);
      setConfirmBulkDelete(false);
      setMessage(`${selectedVisible.length} tasks removed from your calendar.`);
    }
  }
  function save(next: CalendarOptions) {
    try {
      localStorage.setItem(
        `garden-os-calendar-${userId}`,
        JSON.stringify(next),
      );
      setOptions(next);
      setMessage("");
      return true;
    } catch {
      setMessage(
        "Could not save calendar changes in this browser. Try exporting your vault to keep a backup.",
      );
      return false;
    }
  }
  function editTaskSave(event: React.FormEvent) {
    event.preventDefault();
    if (!editingTaskId || !editTitle.trim() || !editDate) return;
    const updated = {
      ...options.tasks,
      [editingTaskId]: { ...options.tasks[editingTaskId], title: editTitle.trim(), detail: editDetail.trim(), date: editDate },
    };
    if (save({ ...options, tasks: updated })) {
      setEditingTaskId(null);
      setMessage("Task updated.");
    }
  }
  function taskChange(id: string, value: CalendarOptions["tasks"][string]) {
    save({ ...options, tasks: { ...options.tasks, [id]: { ...options.tasks[id], ...value } } });
  }
  const active = plants.filter(
    (p) => options.plants[p.id]?.included ?? includedByDefault(p),
  ).length;
  return (
    <section
      className="interior-page conservatory-calendar atelier-welcoming-page outline-none"
      ref={headingRef}
      tabIndex={-1}
    >
      <div className="calendar-overview-card">
        <InteriorHeader
          illustration="calendar"
          title="Calendar"
          eyebrow={`${location || "Your growing year"} · ${year}`}
          description="Care reminders and upcoming sowing, planting, and harvest tasks, all in one place."
        />
        <details className="calendar-focus">
          <summary className="calendar-disclosure-summary">
            <span className="calendar-disclosure-summary-content">
              <span className="calendar-disclosure-label">Next steps</span>
              <span className="calendar-focus-count">
                <span>{nextStepsCount} {nextStepsCount === 1 ? "task" : "tasks"} this week</span>
                {!!focus.review.length && <span>· {focus.review.length} earlier</span>}
              </span>
            </span>
          </summary>
          <div className="calendar-focus-content">
            <h2 id="calendar-focus-title" className="font-serif text-2xl">Today & this week</h2>
            <p className="seasonal-muted mt-2 text-sm">Open a task for its instructions and timing. Suggested dates are flexible planning targets.</p>
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <section><h3 className="mb-3 text-lg font-semibold">Today · {focus.today.length}</h3>
                {focus.today.length ? <CalendarTaskCards options={options} tasks={focus.today} onOpen={setDetailId} /> : <p className="seasonal-muted py-4">Nothing scheduled today. Enjoy a little breathing room.</p>}
              </section>
              <section><h3 className="mb-3 text-lg font-semibold">Coming up this week · {focus.upcoming.length}</h3>
                {focus.upcoming.length ? <CalendarTaskCards options={options} tasks={focus.upcoming} onOpen={setDetailId} /> : <p className="seasonal-muted py-4">No more tasks scheduled this week.</p>}
              </section>
            </div>
            {!!focus.review.length && <details className="mt-5 border-t pt-4"><summary className="cursor-pointer text-sm font-semibold">Review earlier tasks · {focus.review.length}</summary><p className="seasonal-muted my-3 text-sm">These dates have passed. Check whether each task still applies, then reschedule it or mark it not needed. A past date alone does not mean a plant is at risk.</p><CalendarTaskCards options={options} tasks={focus.review} onOpen={setDetailId} /></details>}
          </div>
        </details>
      </div>

      <div className="interior-toolbar calendar-toolbar">
        <div className="calendar-view-controls">
          <button
            aria-pressed={view === "week"}
            onClick={() => {
              setDayOpen(false);
              setSelectedTaskIds([]);
              setView("week");
              setSelectedDay(null);
              setYear(currentYear);
            }}
            className={`rounded-xl border px-4 py-3 font-bold ${view === "week" ? "seasonal-button text-white" : "seasonal-outline"}`}
          >
            This Week
          </button>
          <button
            aria-pressed={view === "month"}
            onClick={() => {
              setView("month");
              setSelectedDay(`${month}-01`);
              setYear(Number(month.slice(0, 4)));
            }}
            className={`rounded-xl border px-4 py-3 font-bold ${view === "month" ? "seasonal-button text-white" : "seasonal-outline"}`}
          >
            Monthly Calendar
          </button>
          <button
            type="button"
            aria-pressed={view === "season"}
            onClick={() => {
              setDayOpen(false);
              setSelectedTaskIds([]);
              setView("season");
            }}
            className={`rounded-xl border px-4 py-3 font-bold ${view === "season" ? "seasonal-button text-white" : "seasonal-outline"}`}
          >
            Season at a glance
          </button>
          {view === "month" && (
            <label className="text-sm font-bold">
              Month
              <input
                aria-label="Calendar month"
                type="month"
                value={month}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDay(`${e.target.value}-01`);
                    setMonth(e.target.value);
                    setYear(Number(e.target.value.slice(0, 4)));
                  }
                }}
                className="seasonal-input ml-2 rounded-xl border p-2"
              />
            </label>
          )}
        </div>
        <button
          type="button"
          onClick={() => setAddingReminder(true)}
          className="seasonal-button calendar-add-reminder"
        >
          Add reminder
        </button>
      </div>
      {view === "month" && <>
        <div className="mb-3"><AddTaskButton userId={userId} onSaved={setOptions} announceSaved /></div>
        <BotanicalCalendar
          month={month}
          today={today}
          tasks={tasks}
          selectedDay={selectedDay}
          onSelect={(date) => {
            setSelectedDay(date);
            setSelectedTaskIds([]);
            const dayTasks = tasks.filter(task => task.date === date);
            if (dayTasks.length === 1) {
              setDayOpen(false);
              setDetailId(dayTasks[0].id);
            } else setDayOpen(true);
          }}
          onTask={(id) => { setDayOpen(false); setDetailId(id); }}
          onMonth={(value) => {
            setMonth(value);
            setYear(Number(value.slice(0, 4)));
            setSelectedDay(`${value}-01`);
          }}
        />
      </>}

      {view === "season" && <SeasonAtAGlance userId={userId} garden={garden} gardens={gardens} spaces={spaces} options={options} currentYear={currentYear} onAddPlant={onAddPlant} />}

      {view === "week" && <div className="mt-4 grid gap-4">
        <section className="seasonal-card rounded-2xl border p-4 sm:p-6" aria-labelledby="calendar-guide-title">
          <h2 id="calendar-guide-title" className="font-serif text-2xl">Planting guide</h2>
          <p className="seasonal-muted mt-1 text-sm">{shortDate(today)} – {shortDate(weekEnd)}</p>
          {!guideGroups.size && <p className="seasonal-muted mt-3 text-sm">No new planting or care suggestions for your saved crops this week.</p>}
          {[...guideGroups].map(([key, group]) => (
            <details key={key} className="mt-3 rounded-xl border border-[var(--border)] p-3">
              <summary className="cursor-pointer font-semibold">
                {group[0].title} · {group.map(task => task.plant).join(", ")}
                <span className="seasonal-muted ml-2 text-sm font-normal">{shortDate(group[0].date)}</span>
              </summary>
              {group.map(task => <div key={task.id} className="mt-3 border-t border-[var(--border)] pt-3">
                <h3 className="font-semibold">{task.plant}</h3>
                <p className="seasonal-muted my-2 text-sm">{task.detail}</p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" className="seasonal-button min-h-11 rounded-lg px-3" onClick={() => taskChange(task.id, { saved: true, reminderDaysBefore: null })}>Add to calendar</button>
                  <button type="button" className="seasonal-link min-h-11" onClick={() => setDetailId(task.id)}>Task details</button>
                </div>
              </div>)}
            </details>
          ))}
        </section>
        <section className="seasonal-card rounded-2xl border p-4 sm:p-6" aria-labelledby="calendar-personal-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="calendar-personal-title" className="font-serif text-2xl">My tasks</h2>
            <AddTaskButton userId={userId} onSaved={setOptions} announceSaved />
          </div>
          {!personalTasks.length && <p className="seasonal-muted mt-3 text-sm">Add a task or save a suggestion from the planting guide.</p>}
          {personalTasks.map(task => {
            const daysBefore = taskReminderDays(options, task.id);
            return <div key={task.id} className="mt-3 flex items-start gap-3 border-t border-[var(--border)] pt-3">
              <input className="mt-2 size-5 shrink-0" type="checkbox" aria-label={`Complete ${task.title}`} checked={task.status === "done"} onChange={event => taskChange(task.id, { status: event.target.checked ? "done" : undefined })} />
              <div>
                <button type="button" className="seasonal-link text-left font-semibold" onClick={() => setDetailId(task.id)}>{task.title}{task.plant !== "Personal task" && ` · ${task.plant}`}</button>
                <p className="seasonal-muted text-sm">{shortDate(task.date)}{task.status === "skipped" ? " · Not needed" : task.date < today && !task.status ? " · Overdue" : ""}</p>
                {!task.status && daysBefore !== null && <p className="seasonal-muted text-sm">Reminder · {shortDate(shiftDay(task.date, -daysBefore))}</p>}
              </div>
            </div>;
          })}
          {message && <p role="status" className="mt-3 text-sm">{message}</p>}
        </section>
      </div>}
      {userId !== "guest" && <WeeklyEmail guest={false} gardens={gardens} gardenId={garden?.id || ""} />}

      {view !== "season" && !plants.length && <section className="seasonal-card my-6 rounded-2xl border p-5 sm:p-7" aria-labelledby="calendar-start-title">
        <p className="modern-eyebrow">Start with one small thing</p>
        <h2 id="calendar-start-title" className="font-serif text-3xl">Make this calendar yours</h2>
        <p className="seasonal-muted mt-3 max-w-2xl text-sm leading-7">Save a task like checking a seed packet or watering a pot. No plant is needed. For plant-specific suggestions, add your first plant to a growing space.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="seasonal-outline min-h-11 rounded-xl border px-4" onClick={onAddPlant}>{garden ? "Add your first plant" : "Create your first garden"}</button>
        </div>
        <p className="seasonal-muted mt-3 text-xs">{userId === "guest" ? "Saved only in this browser. Use Save to an account above to keep it across devices." : "Your tasks use your account’s existing synchronization."}</p>
      </section>}

      <details className="calendar-planning">
        <summary className="calendar-disclosure-summary">
          <span className="calendar-disclosure-summary-content">
            <span className="calendar-disclosure-label">Planning overview & frost dates</span>
          </span>
        </summary>
        <div className="calendar-planning-content">
          <InteriorStats
            items={[
              { label: "Plants in your plan", value: active },
              {
                label: "Steps this week",
                value: weeklyTasks.filter(
                  (t) =>
                    t.date >= today && t.date <= shiftDay(today, 6) && !t.status,
                ).length,
              },
              {
                label: "Spring frost anchor",
                value: new Date(
                  `2000-${options.lastFrost}T12:00:00`,
                ).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
              },
              {
                label: "Fall frost anchor",
                value: new Date(
                  `2000-${options.firstFrost}T12:00:00`,
                ).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
              },
            ]}
          />
          <p className="seasonal-muted mt-3 text-sm">Location is optional. Set your own frost dates below to adjust planting recommendations. These dates are planning estimates, not a local weather forecast.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-bold">
              Spring frost planning date
              <input
                aria-label="Spring frost planning date"
                type="date"
                value={`${year}-${options.lastFrost}`}
                onChange={(e) => {
                  if (e.target.value)
                    save({ ...options, lastFrost: e.target.value.slice(5) });
                }}
                className="seasonal-input mt-2 block min-h-11 w-full rounded-xl border p-2"
              />
            </label>
            <label className="text-sm font-bold">
              Fall frost planning date
              <input
                aria-label="Fall frost planning date"
                type="date"
                value={`${year}-${options.firstFrost}`}
                onChange={(e) => {
                  if (e.target.value)
                    save({ ...options, firstFrost: e.target.value.slice(5) });
                }}
                className="seasonal-input mt-2 block min-h-11 w-full rounded-xl border p-2"
              />
            </label>
          </div>
          <p className="seasonal-muted mt-3 text-xs">
            May 15 and October 15 are adjustable planning anchors, not
            guaranteed frost dates. Past-only and “Not Growing Again” entries
            are excluded by default.
          </p>
          <h3 className="mt-6 text-base font-semibold">Plants in your plan</h3>
          <p className="seasonal-muted mt-2 text-sm">Choose which plants contribute suggestions and whether they grow indoors or outdoors.</p>
          {!plants.length && <p className="seasonal-muted mt-3 text-sm">Add a plant to your garden to include it in your plan.</p>}
          <div className="calendar-planning-plants mt-4 grid max-h-80 gap-2 overflow-auto sm:grid-cols-2">
            {[...plants]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <div
                  key={p.id}
                  className="seasonal-outline flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
                >
                  <label className="flex min-h-11 min-w-0 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={
                        options.plants[p.id]?.included ?? includedByDefault(p)
                      }
                      onChange={(e) =>
                        save({
                          ...options,
                          plants: {
                            ...options.plants,
                            [p.id]: {
                              ...options.plants[p.id],
                              included: e.target.checked,
                            },
                          },
                        })
                      }
                    />
                    {p.name}
                    {p.variety ? ` · ${p.variety}` : ""}
                  </label>
                  <select
                    aria-label={`Growing setting for ${p.name} ${p.variety}`}
                    value={options.plants[p.id]?.mode ?? defaultMode(p)}
                    onChange={(e) =>
                      save({
                        ...options,
                        plants: {
                          ...options.plants,
                          [p.id]: {
                            ...options.plants[p.id],
                            mode: e.target.value as "indoor" | "outdoor",
                          },
                        },
                      })
                    }
                    className="seasonal-input min-h-11 rounded-lg border p-2 text-xs"
                  >
                    <option value="outdoor">Outdoor</option>
                    <option value="indoor">Indoor</option>
                  </select>
                </div>
              ))}
          </div>
          {message && <p role="status" className="mt-3 text-sm">{message}</p>}
        </div>
      </details>

      {userId !== "guest" && (
        <PhoneReminders
          userId={userId}
          tasks={reminderTasks}
          showControls={addingReminder && !!controlsTarget}
          controlsTarget={controlsTarget}
        />
      )}
      {userId === "guest" && addingReminder && (
        <p className="interior-notice">
          Your calendar reminders are saved on this device. Background phone
          delivery requires an account; use Save to an account above.
        </p>
      )}
      {addingReminder && (
        <Dialog title="Add reminder" onClose={() => setAddingReminder(false)}>
          {plants.length ? (
            <>
              <label className="block text-sm font-bold">
                Plant
                <select
                  className="seasonal-input mt-2 w-full rounded-xl border p-3"
                  value={selectedPlantId}
                  onChange={(event) => setSelectedPlantId(event.target.value)}
                >
                  {[...plants]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((plant) => (
                      <option key={plant.id} value={plant.id}>
                        {plant.name}
                        {plant.variety ? ` · ${plant.variety}` : ""}
                      </option>
                    ))}
                </select>
              </label>
              {plants.find((plant) => plant.id === selectedPlantId) && (
                <PlantReminders
                  key={selectedPlantId}
                  plant={plants.find((plant) => plant.id === selectedPlantId)!}
                  options={options}
                  onSave={save}
                />
              )}
            </>
          ) : (
            <div>
              <p className="seasonal-muted mb-4">Plant reminders need a saved plant. Add one to a bed or container to get started.</p>
              <button type="button" className="seasonal-button min-h-11 rounded-xl px-4" onClick={() => { setAddingReminder(false); onAddPlant(); }}>{garden ? "Add your first plant" : "Create your first garden"}</button>
              <p className="seasonal-muted mt-4 text-sm">For a task that is not tied to a plant, close this window and choose Add task.</p>
            </div>
          )}
          <div ref={setControlsTarget} />
        </Dialog>
      )}
      {editingTaskId && <Dialog title="Edit calendar task" onClose={() => setEditingTaskId(null)}>
        <form className="mt-3 grid gap-4" onSubmit={editTaskSave}>
          <label className="grid gap-2 text-sm font-semibold">Task name<input className="seasonal-input rounded-lg border p-3" required maxLength={180} value={editTitle} onChange={e => setEditTitle(e.target.value)} /></label>
          <label className="grid gap-2 text-sm font-semibold">Description<textarea className="seasonal-input rounded-lg border p-3" rows={4} maxLength={5000} value={editDetail} onChange={e => setEditDetail(e.target.value)} /></label>
          <label className="grid gap-2 text-sm font-semibold">Date<input className="seasonal-input rounded-lg border p-3" type="date" required value={editDate} onChange={e => setEditDate(e.target.value)} /></label>
          <p className="seasonal-muted text-xs">Changes to suggested tasks apply only to this task, not your other plant recommendations.</p>
          <div className="flex gap-3"><button className="seasonal-button rounded-lg px-4 py-2" type="submit">Save changes</button><button type="button" className="seasonal-outline rounded-lg border px-4 py-2" onClick={() => setEditingTaskId(null)}>Cancel</button></div>
        </form>
      </Dialog>}
      {confirmBulkDelete && <Dialog title="Delete selected calendar tasks?" onClose={() => setConfirmBulkDelete(false)}>
        <p className="text-sm">Remove {selectedVisible.length} selected tasks? Saved reminders will be deleted. Planning suggestions will be hidden from your calendar. This cannot be undone from this dialog.</p>
        <div className="mt-5 flex gap-3">
          <button type="button" className="seasonal-button rounded-lg px-4 py-2" onClick={deleteSelectedTasks}>Delete {selectedVisible.length} tasks</button>
          <button type="button" className="seasonal-outline rounded-lg border px-4 py-2" onClick={() => setConfirmBulkDelete(false)}>Cancel</button>
        </div>
      </Dialog>}
      {dayOpen && !detailTask && !editingTaskId && !confirmBulkDelete && <Dialog title={selectedDay
        ? new Date(`${selectedDay}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })
        : "Tasks"} onClose={() => setDayOpen(false)}>
        <p className="seasonal-muted mb-4 text-sm">Choose a task for its instructions, timing and completion controls.</p>
      {visibleTasks.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" aria-label="Select all visible calendar tasks" checked={allSelected} onChange={e => setSelectedTaskIds(e.target.checked ? visibleTasks.map(t => t.id) : [])} />
            Select all ({visibleTasks.length})
          </label>
          {selectedVisible.length > 0 && <>
            <span className="seasonal-muted text-sm">{selectedVisible.length} selected</span>
            <button type="button" className="seasonal-button rounded-lg px-4 py-2 text-sm" onClick={markSelectedDone}>Mark selected done</button>
            <button type="button" className="seasonal-outline rounded-lg border px-4 py-2 text-sm" onClick={() => setConfirmBulkDelete(true)}>Delete selected</button>
            <button type="button" className="seasonal-link text-sm underline" onClick={() => setSelectedTaskIds([])}>Clear selection</button>
          </>}
        </div>
      )}

        {!visibleTasks.length && <p className="py-5">Nothing scheduled for this day. Enjoy a little breathing room.</p>}
        <CalendarTaskCards options={options} key={`${selectedDay || view}-${month}`} tasks={visibleTasks} onOpen={setDetailId} selected={selectedTaskIds} onSelect={(id, checked) => setSelectedTaskIds(current => checked ? [...new Set([...current, id])] : current.filter(value => value !== id))} />
        {message && <p role="status" className="mt-3 text-sm">{message}</p>}
      </Dialog>}
      {detailTask && timing && <Dialog title={detailTask.title} onClose={() => setDetailId(null)}>
        {dayOpen && <button type="button" className="seasonal-link mb-3 min-h-11" onClick={() => setDetailId(null)}>← Back to tasks</button>}
        <p className="text-lg font-semibold">{detailTask.plant}</p>
        <p className="seasonal-muted mt-2 text-sm">{(detailTask.id.startsWith("custom|") || options.tasks[detailTask.id]?.saved) ? "You saved this task." : "Suggested from your saved plants and calendar planning dates. Check plant stage and local conditions before acting."}</p>
        <dl className="my-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs font-semibold">Scheduled for</dt><dd>{detailTask.date}</dd></div>
          <div><dt className="text-xs font-semibold">Time needed</dt><dd>{timing.duration}</dd></div>
          <div><dt className="text-xs font-semibold">Deadline</dt><dd>{timing.deadline ? `${timing.deadline} (set by you)` : "No fixed deadline recorded"}</dd></div>
        </dl>
        <h3 className="font-semibold">What to do</h3><p className="seasonal-muted mt-2 whitespace-pre-wrap text-sm leading-7">{detailTask.detail}</p>
        <div className="my-5 flex flex-wrap gap-3">
          {detailTask.status ? <><span>{detailTask.status === "done" ? "Completed" : "Not needed"}</span><button type="button" className="seasonal-outline min-h-11 rounded-lg border px-4" onClick={() => taskChange(detailTask.id, { status: undefined })}>Undo</button></> : <>
            <button type="button" className="seasonal-button min-h-11 rounded-lg px-4" onClick={() => { taskChange(detailTask.id, { status: "done" }); }}>Mark done</button>
            <button type="button" className="seasonal-outline min-h-11 rounded-lg border px-4" onClick={() => { taskChange(detailTask.id, { status: "skipped" }); }}>Not needed</button>
          </>}
          <button type="button" className="seasonal-link min-h-11" onClick={() => { setDetailId(null); setEditingTaskId(detailTask.id); setEditTitle(detailTask.title); setEditDetail(detailTask.detail); setEditDate(detailTask.date); }}>Edit instructions</button>
        </div>
        <form key={`${detailTask.id}-${detailTask.date}`} className="grid gap-4 rounded-xl border p-4" onSubmit={event => {
          event.preventDefault(); const form = new FormData(event.currentTarget);
          const date = String(form.get("date")); const dueDate = String(form.get("deadline") || "");
          if (dueDate && dueDate < date) { setMessage("The deadline must be on or after the scheduled date."); return; }
          const minutes = Number(form.get("minutes")) || undefined;
          const reminder = form.get("reminder");
          const reminderDaysBefore = reminder === "none" ? null : reminder === "1" ? 1 : reminder === "0" ? 0 : undefined;
          if (save({ ...options, tasks: { ...options.tasks, [detailTask.id]: { ...options.tasks[detailTask.id], date, dueDate, minutes, reminderDaysBefore } } })) setMessage("Task timing saved.");
        }}>
          <label className="grid gap-2 text-sm">Reschedule<input name="date" type="date" required defaultValue={detailTask.date} className="seasonal-input rounded-lg border p-3" /></label>
          {(detailTask.id.startsWith("custom|") || options.tasks[detailTask.id]?.saved) && <label className="grid gap-2 text-sm">Phone reminder
            <select name="reminder" aria-label="Phone reminder" defaultValue={taskReminderDays(options, detailTask.id) ?? "none"} className="seasonal-input rounded-lg border p-3">
              <option value="none">No reminder</option><option value="0">On the scheduled date</option><option value="1">One day before</option>
            </select>
          </label>}
          <label className="grid gap-2 text-sm">Deadline (optional)<input name="deadline" type="date" defaultValue={timing.deadline} className="seasonal-input rounded-lg border p-3" /></label>
          <label className="grid gap-2 text-sm">Your time estimate in minutes (optional)<input name="minutes" type="number" min="1" max="1440" step="1" defaultValue={options.tasks[detailTask.id]?.minutes || ""} className="seasonal-input rounded-lg border p-3" /></label>
          <p className="seasonal-muted text-xs">Use a deadline only when you know one applies. Estimates depend on the number of plants and the work involved.</p>
          <button type="submit" className="seasonal-button min-h-11 rounded-lg px-4">Save timing</button>
        </form>
        {message && <p role="status" className="mt-3 text-sm">{message}</p>}
      </Dialog>}

      <WeeklyBriefing
        guest={userId === "guest"}
        garden={garden}
        options={options}
        onSave={save}
      />
      <p className="seasonal-muted mt-6 text-xs leading-6">
        Planning guidance:{" "}
        <a
          href="https://extension.illinois.edu/gardening/when-plant"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Illinois Extension planting guide
        </a>{" "}
        and{" "}
        <a
          href="https://extension.illinois.edu/blogs/good-growing/2023-02-10-when-should-i-start-my-seeds"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          seed-starting guidance
        </a>
        . Flower and fruit care entries are review prompts; use species-specific
        instructions. Planning choices sync with your account when cloud storage
        is connected.
      </p>
    </section>
  );
}
