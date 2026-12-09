import type {IllustratedBed} from './illustrated-garden.ts';
export type ReplayPage = { bed: string | null; month: number | null; year?:number; map?:true; layout?:string; art?:IllustratedBed };

export function readReplayPage(params: URLSearchParams): ReplayPage | null {
  const map=params.get("view")==="garden-layout";
  if ((!map && params.get("view") !== "my-gardens") || !params.get("garden") || params.get("replay") !== "1") return null;
  const raw = params.get("month") ?? "";
  const year=Number(params.get("replayYear"));
  return {
    bed: params.get("bed") || null,
    ...(map?{map:true as const,layout:params.get("layoutFrom")||undefined}:{}),
    ...(year>=1900&&year<=2200&&Number.isInteger(year)?{year}:{}),
    month: /^(?:[1-9]|1[0-2])$/.test(raw) ? Number(raw) : null,
  };
}

export function clearReplayPage(params: URLSearchParams) {
  for (const key of ["replay", "bed", "month", "replayYear", "layoutFrom", "mapMonth", "mapItem"]) params.delete(key);
}

export function monthForGarden(year: number, today = new Date()) {
  return year === today.getFullYear() ? today.getMonth() + 1 : 6;
}
