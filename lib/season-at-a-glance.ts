import { readDetails, type Plant, type Space } from "./garden.ts";
import { shiftDay } from "./growing-calendar.ts";

type Dates = [string, string];
type Guide = {
  names: RegExp;
  icon: string;
  method: "sow" | "transplant";
  frostOffset: number;
  days: [number, number];
  tender: boolean;
};

// Approximate first-harvest offsets, not harvest duration. Transplant and
// direct-sow timings are kept separate. Packet and cultivar guidance take priority.
// https://extension.umn.edu/vegetable-growing-guides-farmers/crop-and-field-planning-tools-vegetable-farmers
// https://yardandgarden.extension.iastate.edu/how-to/vegetable-harvest-guide
// https://extension.oregonstate.edu/catalog/em-9032-educators-guide-vegetable-gardening
const guides: Guide[] = [
  { names: /\btomato(?:es)?\b/, icon: "🍅", method: "transplant", frostOffset: 10, days: [65, 85], tender: true },
  { names: /\b(?:bell|sweet|green) peppers?\b/, icon: "🫑", method: "transplant", frostOffset: 28, days: [50, 70], tender: true },
  { names: /\b(?:peppers?|habanero|serrano|scotch bonnet|jalape[nñ]o)\b/, icon: "🌶️", method: "transplant", frostOffset: 28, days: [72, 90], tender: true },
  { names: /\bbroccoli\b/, icon: "🥦", method: "transplant", frostOffset: -14, days: [55, 65], tender: false },
  { names: /\bcabbages?\b/, icon: "🥬", method: "transplant", frostOffset: -14, days: [50, 100], tender: false },
  { names: /\b(?:zucchini|summer squash)\b/, icon: "🌿", method: "transplant", frostOffset: 10, days: [50, 55], tender: true },
  { names: /\b(?:leaf |looseleaf )?lettuce\b/, icon: "🥬", method: "sow", frostOffset: -28, days: [45, 60], tender: false },
  { names: /\bcarrots?\b/, icon: "🥕", method: "sow", frostOffset: -21, days: [55, 75], tender: false },
  { names: /\bcucumbers?\b/, icon: "🥒", method: "sow", frostOffset: 10, days: [55, 65], tender: true },
  { names: /\b(?:green|snap|string|bush|pole) beans?\b/, icon: "🫛", method: "sow", frostOffset: 10, days: [50, 55], tender: true },
  { names: /\b(?:snap|sugar snap) peas?\b/, icon: "🫛", method: "sow", frostOffset: -28, days: [50, 65], tender: false },
  { names: /\bsweet corn\b/, icon: "🌽", method: "sow", frostOffset: 10, days: [70, 85], tender: true },
];

export type SeasonPlant = {
  key: string;
  plant: Plant;
  space: string;
  icon: string;
  planting: string | null;
  plantingLabel: string;
  growing: Dates | null;
  firstHarvest: Dates | null;
  loggedHarvest: string | null;
  frostRisk: boolean;
};

function validDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function seasonPlants(spaces: readonly Space[], gardenId: string, year: number, lastFrost: string, firstFrost: string): SeasonPlant[] {
  const start = `${year}-01-01`, end = `${year}-12-31`;
  const spring = `${year}-${lastFrost}`, fall = `${year}-${firstFrost}`;
  return spaces.flatMap(space => {
    if (space.garden_id !== gardenId) return [];
    let details;
    try { details = readDetails(space.notes); } catch { return []; }
    if (details.archived) return [];
    return details.plants.flatMap(plant => {
      const recorded = validDay(plant.planted) ? plant.planted : null;
      const cropName = `${plant.name} ${plant.variety}`.toLowerCase();
      const outdoor = space.type !== "Hydroponic" && !/houseplant|indoor/i.test(plant.category ?? "") && !/indoor|windowsill/i.test(space.name ?? "");
      const guide = outdoor && !/\b(?:flower|ornamental|head lettuce|iceberg|romaine)\b/i.test(`${plant.category ?? ""} ${cropName}`) ? guides.find(match => match.names.test(cropName)) : undefined;
      const loggedHarvest = details.entries
        .filter(entry => entry.kind === "Harvest" && entry.plantId === plant.id && validDay(entry.date) && entry.date >= start && entry.date <= end)
        .map(entry => entry.date).sort()[0] ?? null;
      // Finished or undated in-ground plants already growing should not acquire fictitious planting dates.
      const planting = recorded ?? (guide && plant.status === "Planned" && validDay(spring) ? shiftDay(spring, guide.frostOffset) : null);
      const projection: Dates | null = guide && planting && plant.status !== "Finished"
        ? [shiftDay(planting, guide.days[0]), shiftDay(planting, guide.days[1])] : null;
      const overwinteredGarlic = /\bgarlic\b/.test(cropName) && plant.status !== "Finished" && recorded && recorded >= `${year - 1}-09-01` && recorded < start;
      if (recorded && (recorded > end || (recorded < start && !overwinteredGarlic && (projection?.[1] ?? "") < start)) && !loggedHarvest) return [];
      const firstHarvest = loggedHarvest ? null : projection;
      const first = loggedHarvest ?? firstHarvest?.[0];
      return [{
        key: `${space.id}:${plant.id}`, plant, space: space.name,
        icon: guide?.icon ?? (/vegetable|fruit|herb/i.test(plant.category ?? "") ? "🌿" : "🌱"),
        planting, plantingLabel: recorded ? (plant.status === "Planned" ? "Saved planting plan" : "Recorded planting") : guide?.method === "sow" ? "Suggested direct sowing" : "Suggested transplanting",
        growing: planting && first && planting < first ? [planting, shiftDay(first, -1)] as Dates : null,
        firstHarvest, loggedHarvest,
        frostRisk: Boolean(firstHarvest && guide?.tender && validDay(fall) && firstHarvest[1] >= fall),
      }];
    });
  }).sort((a, b) => a.plant.name.localeCompare(b.plant.name) || a.space.localeCompare(b.space) || (a.planting ?? "").localeCompare(b.planting ?? ""));
}

export function monthSpan(dates: Dates | null, year: number) {
  if (!dates || dates[0] > dates[1]) return null;
  const start = `${year}-01-01`, end = `${year}-12-31`;
  if (dates[1] < start || dates[0] > end) return null;
  return {
    gridColumn: `${Number((dates[0] < start ? start : dates[0]).slice(5, 7))} / ${Number((dates[1] > end ? end : dates[1]).slice(5, 7)) + 1}`,
  };
}
