import { packetSeedTiming } from "./seed-timing.ts";
import type { VaultPlant } from "../components/PlantVault";
export type PlantReminder = {
  id: string;
  plantId: string;
  title: string;
  date: string;
  notes?: string;
  seedStartSeason?: string;
  reminderDaysBefore?: 0 | 1 | null;
};
export type CalendarOptions = {
  reminders?: PlantReminder[];
  weekly?: import("./weekly-brief").WeeklyPreferences;
  lastFrost: string;
  firstFrost: string;
  plants: Record<string, { included?: boolean; mode?: "indoor" | "outdoor" }>;
  tasks: Record<string, { status?: "done" | "skipped"; date?: string; hidden?: boolean; title?: string; detail?: string; minutes?: number; dueDate?: string; saved?: boolean; reminderDaysBefore?: 0 | 1 | null; savedDetails?: Pick<GrowingTask, "date" | "title" | "plant" | "detail" | "plantIds"> }>;
};
export type GrowingTask = {
  id: string;
  date: string;
  title: string;
  plant: string;
  detail: string;
  status?: "done" | "skipped";
  plantIds?: string[];
};
export const calendarDefaults: CalendarOptions = {
  lastFrost: "05-15",
  firstFrost: "10-15",
  plants: {},
  tasks: {},
};
export function localDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function shiftDay(day: string, days: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function includedByDefault(p: VaultPlant) {
  return (
    !p.statuses.includes("Not Growing Again") &&
    p.statuses.some((s) =>
      ["Growing Now", "Have Seeds", "Have Plant", "Wishlist"].includes(s),
    )
  );
}
export function defaultMode(p: VaultPlant): "indoor" | "outdoor" {
  return p.category === "Houseplant / Indoor" ||
    /selected for indoor|included in the indoor|hydroponic|windowsill/i.test(
      p.notes,
    )
    ? "indoor"
    : "outdoor";
}
const perennial =
  /salvia|hollyhock|painted daisy|dianthus|sedum|catmint|nepeta|echinacea|coneflower|yarrow|aster|rudbeckia|astilbe|hosta|heuchera|anemone|lamb.s ear|hydrangea|agastache|penstemon|forest grass|brunnera|epimedium|rose/i;
export function buildGrowingTasks(
  plants: VaultPlant[],
  year: number,
  options: CalendarOptions = calendarDefaults,
): GrowingTask[] {
  const last = `${year}-${options.lastFrost}`,
    first = `${year}-${options.firstFrost}`;
  const result: GrowingTask[] = [];
  // Each plant type shares a task across its included varieties, keeping reminders manageable.
  const groups = new Map<string, VaultPlant[]>();
  for (const p of plants) {
    if (!(options.plants[p.id]?.included ?? includedByDefault(p))) continue;
    const mode = options.plants[p.id]?.mode ?? defaultMode(p);
    const key = p.name.trim().toLowerCase() + "|" + mode;
    groups.set(key, [...(groups.get(key) || []), p]);
  }
  for (const [key, group] of groups) {
    const p = group[0],
      name = p.name.trim(),
      n = name.toLowerCase(),
      indoor = key.endsWith("|indoor");
    const varieties = [
      ...new Set(group.map((x) => x.variety).filter(Boolean)),
    ].join(", ");
    const add = (date: string, title: string, detail: string) => {
      let id = `${year}|${key}|${title}|${date}`;
      // Earlier versions added the seed-start offset instead of subtracting it.
      // Retain explicit edits under that old ID while correcting unedited dates.
      if (title === "Review seed-starting window" && !options.tasks[id]) {
        const cool =
          /lettuce|broccoli|cabbage|kale|spinach|arugula|radish|carrot|onion|leek|pansy|^potato$/.test(
            n,
          );
        const plantDate = cool ? shiftDay(last, -21) : shiftDay(last, 10);
        const days = /pepper|celery|onion|leek/.test(n)
          ? 70
          : /tomato|basil|zinnia|cosmos|marigold/.test(n)
            ? 42
            : 56;
        const oldId = `${year}|${key}|${title}|${shiftDay(plantDate, days)}`;
        if (options.tasks[oldId]) id = oldId;
      }
      const change = options.tasks[id];
      if (change?.hidden) return;
      result.push({
        id,
        date: change?.date || change?.savedDetails?.date || date,
        title: change?.title ?? change?.savedDetails?.title ?? title,
        plant: change?.savedDetails?.plant ?? name,
        plantIds: change?.savedDetails?.plantIds ?? group.map((p) => p.id),
        detail: change?.detail ?? change?.savedDetails?.detail ?? (detail + (varieties ? ` Varieties: ${varieties}.` : "")),
        status: change?.status,
      });
    };
    const on = (md: string, title: string, detail: string) =>
      add(`${year}-${md}`, title, detail);
    if (indoor) {
      for (
        let m = 1;
        group.some((p) =>
          p.statuses.some((s) => s === "Growing Now" || s === "Have Plant"),
        ) && m <= 12;
        m++
      )
        on(
          `${String(m).padStart(2, "0")}-05`,
          "Check indoor growing conditions",
          "Check light, moisture and pests. For hydroponics, check water level and follow your nutrient label. Adjust to the plant's growth; do not fertilize automatically.",
        );
      addCareChecks(group, year, add, true, last, first);
      on(
        "01-15",
        "Plan your next indoor sowing",
        "Review seed packets, growing space and lighting. Choose a sowing date suitable for your setup.",
      );
      continue;
    }
    on(
      "01-15",
      "Review seeds and next-season plan",
      "Check what you own, germination instructions and supplies before buying or sowing.",
    );
    if (/garlic/.test(n)) {
      on(
        "10-15",
        "Prepare and plant garlic",
        "Use the fall planting window as a starting point; plant before soil freezes, following your supplier's depth and spacing.",
      );
      on(
        "11-01",
        "Check garlic mulch",
        "After cooler weather settles in, check that mulch protects the bed without burying emerging shoots.",
      );
      on(
        "06-10",
        "Check for garlic scapes",
        "For hardneck varieties, watch for curled scapes and harvest as appropriate.",
      );
      on(
        "07-10",
        "Check garlic harvest readiness",
        "Inspect lower-leaf browning and a test bulb. Harvest timing varies; cure in a dry, shaded, ventilated place.",
      );
    } else if (/tulip|allium/.test(n)) {
      on(
        "10-15",
        "Plant spring-flowering bulbs",
        "Check bulb-specific instructions and plant in the autumn window before soil freezes.",
      );
      on(
        "05-20",
        "Care for fading bulb flowers",
        "Remove spent flowers if desired, but let foliage yellow naturally before removing it.",
      );
    } else if (p.category === "Fruit & Berry") {
      on(
        "03-15",
        "Review fruit-specific spring care",
        "Identify the species, cultivar and cane or tree age before pruning. Check an appropriate pruning guide; different fruits need different methods.",
      );
      on(
        "04-20",
        "Check fruit plants and mulch",
        "Check new growth, drainage and mulch spacing around stems. Inspect leaves for disease.",
      );
      on(
        "07-01",
        "Watch fruit ripeness and pests",
        "Harvest according to your fruit type and variety. Inspect berries and fruit regularly.",
      );
      on(
        "10-15",
        "Prepare fruit plants for winter",
        "Remove diseased fallen fruit, check water needs and winter protection appropriate to the plant.",
      );
    } else if (perennial.test(n) && p.category === "Flower") {
      if (
        group.some(
          (x) =>
            x.statuses.includes("Have Seeds") ||
            x.statuses.includes("Wishlist"),
        )
      )
        on(
          "03-15",
          "Review perennial seed instructions",
          "Check whether seeds require stratification, special light or a long germination period. Do not assume all perennial seeds share a sowing method.",
        );
      on(
        "04-15",
        "Check perennial spring growth",
        "Identify emerging growth and remove damaged material when appropriate. Leave habitat where possible.",
      );
      on(
        "05-10",
        "Review perennial planting or division",
        "Check the species' planting, division and moisture requirements before disturbing established plants.",
      );
      on(
        "07-01",
        "Check blooms and watering",
        "Inspect flowers, soil moisture and pests. Deadheading depends on the species and whether you want seeds.",
      );
      on(
        "10-20",
        "Prepare perennial beds for winter",
        "Keep useful standing seed heads; remove diseased growth and check species-specific winter protection.",
      );
    } else {
      const cool =
        /lettuce|broccoli|cabbage|kale|spinach|arugula|radish|carrot|onion|leek|pansy|^potato$/.test(
          n,
        );
      const direct =
        /bean|corn|radish|carrot|spinach|arugula|potato|wildflower|shade flower/.test(
          n,
        );
      const packet = group
        .filter((p) => p.statuses.includes("Have Seeds"))
        .map((p) => packetSeedTiming(p, options.lastFrost, year))
        .find(Boolean);
      const warmDate = shiftDay(last, 10),
        plantDate = cool ? shiftDay(last, -21) : warmDate;
      if (!direct)
        add(
          packet?.date ||
            shiftDay(
              plantDate,
              -(/pepper|celery|onion|leek/.test(n)
                ? 70
                : /tomato|basil|zinnia|cosmos|marigold/.test(n)
                  ? 42
                  : 56),
            ),
          "Review seed-starting window",
          "Check the seed packet for timing, germination needs and light. This is an estimated planning date, not a weather forecast.",
        );
      if (!direct)
        add(
          shiftDay(plantDate, -7),
          "Harden off seedlings",
          "Gradually introduce seedlings to outdoor conditions, protecting them from wind, cold and harsh sun.",
        );
      add(
        plantDate,
        /sweet potato/.test(n)
          ? "Review sweet-potato slip planting"
          : direct
            ? "Review outdoor sowing window"
            : "Review transplanting window",
        /sweet potato/.test(n)
          ? "Use slips, not ordinary seeds. Wait for reliably warm soil and nights, and follow the supplier's instructions."
          : "Check actual weather, soil conditions and the seed packet before planting. Warm-season plants need frost-free, warm conditions.",
      );
      if (/lettuce|broccoli|cabbage|kale|spinach|arugula|radish/.test(n)) {
        on(
          "07-15",
          "Plan a fall succession",
          "Count back from your fall frost planning date using days to maturity. Broccoli after garlic, followed by lettuce, can fit your plan.",
        );
        on(
          "08-15",
          "Check fall sowing or transplants",
          "Choose a variety and timing that can mature before cold weather; keep germinating seeds moist.",
        );
      }
      if (p.category === "Flower") {
        on(
          "07-15",
          "Check flowers and save-seed plans",
          "Deadhead for more blooms or leave selected healthy flowers to mature for seed saving.",
        );
        on(
          "09-15",
          "Check seed maturity",
          "Collect only mature, dry seed heads you can identify. Mixes may not reproduce the same assortment.",
        );
      } else {
        on(
          "07-15",
          "Check harvest readiness",
          "Use your variety's maturity and ripeness signs; the calendar cannot know the actual planting date or weather.",
        );
      }
      add(
        shiftDay(first, -14),
        /sweet potato/.test(n)
          ? "Plan sweet-potato harvest"
          : "Plan harvest and frost protection",
        "Watch the local forecast. Harvest tender crops or arrange suitable protection before frost; use actual conditions.",
      );
      on(
        "10-25",
        "Review end-of-season cleanup",
        "Remove diseased material, save useful records and plan soil care. Keep habitat and healthy seed heads where appropriate.",
      );
    }
    addCareChecks(group, year, add, false, last, first);
    for (const md of group.some((p) =>
      p.statuses.some((s) => s === "Growing Now" || s === "Have Plant"),
    )
      ? ["06-05", "07-05", "08-05", "09-05"]
      : [])
      on(
        md,
        "Check soil moisture and pests",
        "Check soil before watering, inspect leaves and growing tips, and log what you notice. Adjust care to rainfall and the plant.",
      );
    on(
      "12-05",
      "Review this year's notes",
      "Record successes, problems and varieties to keep or change next year.",
    );
  }
  for (const reminder of options.reminders || []) {
    const change = options.tasks[reminder.id];
    if (change?.hidden) continue;
    if (!(change?.date || reminder.date).startsWith(`${year}-`)) continue;
    const plant = plants.find((p) => p.id === reminder.plantId);
    if (!plant && reminder.plantId) continue;
    result.push({
      id: reminder.id,
      date: change?.date || reminder.date,
      title: change?.title ?? reminder.title,
      plantIds: plant ? [plant.id] : [],
      plant: plant
        ? [plant.name, plant.variety].filter(Boolean).join(" · ")
        : "Personal task",
      detail: change?.detail ?? (reminder.notes || (plant ? "Your plant reminder." : "Your saved task.")),
      status: change?.status,
    });
  }
  // Once the user saves a suggestion, keep its meaning and timing even if a
  // subsequent frost/plant preference changes its generated ID.
  const generatedIds = new Set(result.map(task => task.id));
  for (const [id, change] of Object.entries(options.tasks)) {
    const saved = change.savedDetails;
    if (!change.saved || !saved || change.hidden || !id.startsWith(`${year}|`) || generatedIds.has(id)) continue;
    if (!validCalendarDate(change.date || saved.date) || typeof saved.plant !== "string" || typeof saved.title !== "string" || typeof saved.detail !== "string") continue;
    const plantIds = Array.isArray(saved.plantIds) ? saved.plantIds.filter(id => typeof id === "string") : undefined;
    result.push({ id, date: change.date || saved.date, title: change.title ?? saved.title, plant:saved.plant, plantIds, detail:change.detail ?? saved.detail, status:change.status });
  }
  return result.sort(
    (a, b) => a.date.localeCompare(b.date) || a.plant.localeCompare(b.plant),
  );
}

export function loadCalendarOptions(userId: string): CalendarOptions {
  try {
    const saved = JSON.parse(
      localStorage.getItem(`garden-os-calendar-${userId}`) || "null",
    );
    if (
      saved &&
      /^\d{2}-\d{2}$/.test(saved.lastFrost) &&
      /^\d{2}-\d{2}$/.test(saved.firstFrost) &&
      saved.plants &&
      saved.tasks
    )
      return {
        ...saved,
        reminders: Array.isArray(saved.reminders) ? saved.reminders : [],
      };
  } catch {}
  return calendarDefaults;
}
export function taskReminderDays(options: CalendarOptions, id: string) {
  const override = options.tasks[id]?.reminderDaysBefore;
  if (override !== undefined) return override;
  const saved = options.reminders?.find((reminder) => reminder.id === id)?.reminderDaysBefore;
  return saved === undefined ? 0 : saved;
}

export function reminderSnapshot(
  plants: VaultPlant[],
  options: CalendarOptions,
  today = localDay(),
) {
  return calendarTaskYears(options, today)
    .flatMap((y) => buildGrowingTasks(plants, y, options))
    .filter((task) => !task.status)
    .flatMap(({ id, date, title, plant }) => {
      const daysBefore = taskReminderDays(options, id);
      if (daysBefore === null) return [];
      const reminderDate = shiftDay(date, -daysBefore);
      return reminderDate >= today ? [{ id, date: reminderDate, title, plant }] : [];
    });
}

export function calendarTaskDetails(task: GrowingTask) {
  return {date:task.date,title:task.title,plant:task.plant,detail:task.detail,plantIds:task.plantIds};
}

export function keepSavedCalendarTaskDetails(
  plants: VaultPlant[], previous: CalendarOptions, next: CalendarOptions,
): CalendarOptions {
  if (previous.lastFrost === next.lastFrost && previous.firstFrost === next.firstFrost && previous.plants === next.plants) return next;
  const legacy = new Set(Object.keys(next.tasks).filter(id => {
    const state = next.tasks[id];
    return state.saved && !state.hidden && !state.savedDetails && /^\d{4}\|/.test(id);
  }));
  if (!legacy.size) return next;
  const tasks = {...next.tasks};
  const years = new Set([...legacy].map(id => Number(id.slice(0,4))));
  for (const year of years) for (const task of buildGrowingTasks(plants, year, previous)) {
    if (legacy.has(task.id)) tasks[task.id] = {...tasks[task.id],savedDetails:calendarTaskDetails(task)};
  }
  return {...next,tasks};
}

function validCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function changedCalendarSourceYears(options: Pick<CalendarOptions, "tasks">, destinationYear?: number) {
  return Object.entries(options.tasks).flatMap(([id, change]) => {
    const sourceYear = Number(id.split("|")[0]);
    const date = change.date || change.savedDetails?.date || "";
    return sourceYear >= 1 && sourceYear <= 9999 && Number.isInteger(sourceYear) && validCalendarDate(date) &&
      (destinationYear === undefined || date.startsWith(`${destinationYear}-`)) ? [sourceYear] : [];
  });
}

/** Include saved task years so overdue and far-future personal tasks remain accessible. */
export function calendarTaskYears(
  options: CalendarOptions,
  today = localDay(),
) {
  const year = Number(today.slice(0, 4));
  return [
    ...new Set([
      year,
      year + 1,
      ...changedCalendarSourceYears(options),
      ...(options.reminders ?? []).map((r) =>
        Number((options.tasks[r.id]?.date || r.date).slice(0, 4)),
      ),
    ]),
  ].filter((y) => Number.isInteger(y) && y >= 1 && y <= 9999);
}

/** Gentle checks for recorded living plants, distributed through the week.
 * Seeds and wishlists never imply an established crop. Outdoor checks use the
 * gardener's frost anchors; they do not assume weather, maturity or soil moisture.
 */
function addCareChecks(
  group: VaultPlant[],
  year: number,
  add: (date: string, title: string, detail: string) => void,
  indoor: boolean,
  last: string,
  first: string,
) {
  const living = group.filter((p) =>
    p.statuses.some((s) => s === "Growing Now" || s === "Have Plant"),
  );
  if (!living.length) return;
  const name = group[0].name.toLowerCase();
  const cool = /lettuce|kale|spinach|arugula|broccoli|cabbage|pea|pansy/.test(
    name,
  );
  const hash = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 7;
  const start = indoor ? `${year}-01-01` : shiftDay(last, cool ? -35 : 10);
  const end = indoor ? `${year}-12-31` : shiftDay(first, cool ? 7 : -7);
  if (start > end) return;
  let index = 0;
  for (
    let date = shiftDay(start, hash);
    date <= end;
    date = shiftDay(date, 7)
  ) {
    const pests = index++ % 2 === 1;
    add(
      date,
      pests ? "Inspect leaves and growing tips" : "Check root-zone moisture",
      pests
        ? "For your recorded living plants, inspect leaf undersides and new growth. Identify damage or insects before treating; many visitors are beneficial. Skip if this crop is no longer growing."
        : "Feel the soil below the surface. Water at the roots only if needed, adjusting for rainfall, pot size and the plant. This is a check, not an instruction to water automatically. Skip if the crop is no longer growing.",
    );
  }
}
