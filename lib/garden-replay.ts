export type ReplayPage = { bed: string | null; month: number | null };

export function readReplayPage(params: URLSearchParams): ReplayPage | null {
  if (params.get("view") !== "my-gardens" || !params.get("garden") || params.get("replay") !== "1") return null;
  const raw = params.get("month") ?? "";
  return {
    bed: params.get("bed") || null,
    month: /^(?:[1-9]|1[0-2])$/.test(raw) ? Number(raw) : null,
  };
}

export function clearReplayPage(params: URLSearchParams) {
  for (const key of ["replay", "bed", "month"]) params.delete(key);
}

export function monthForGarden(year: number, today = new Date()) {
  return year === today.getFullYear() ? today.getMonth() + 1 : 6;
}
