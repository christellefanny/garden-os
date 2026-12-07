import { layoutSpaceDrafts, type Bed } from "./garden-layout.ts";
import type { Space } from "./garden";
import type { LayoutItem } from "./layout-design";

function sourceLayoutId(space: Space): string | undefined {
  try {
    const value = JSON.parse(space.notes ?? "null")?.sourceLayoutId;
    return typeof value === "string" ? value : undefined;
  } catch { return undefined; }
}

/** Custom diagrams link within one garden, never by a name match. */
export function stableLayoutSpaceDrafts(beds: readonly Bed[], spaces: readonly Space[], gardenId: string) {
  if (!gardenId || gardenId === "planning") return [];
  const imported = new Set(spaces.filter(s => s.garden_id === gardenId).map(sourceLayoutId));
  const handled = new Set<string>();
  return beds.flatMap(bed => {
    if (!bed.id || !bed.name.trim() || handled.has(bed.id) || imported.has(bed.id) || bed.spaceId) return [];
    handled.add(bed.id);
    return layoutSpaceDrafts([bed], [], false);
  });
}

/** Show current real spaces without copying, rearranging, or writing their records. */
export function gardenSpaceItems(spaces: readonly Space[], gardenId: string): LayoutItem[] {
  if (!gardenId || gardenId === "planning") return [];
  const scoped = [...new Map(spaces.filter(space => space.garden_id === gardenId).map(space => [space.id, space])).values()]
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const columns = Math.max(1, Math.min(5, Math.ceil(Math.sqrt(scoped.length))));
  const rows = Math.max(1, Math.ceil(scoped.length / columns));
  return scoped.map((space, index) => {
    const kind = /container|grow bag/i.test(space.type) ? "Container" : "Bed";
    const ratio = space.length_feet && space.width_feet ? space.length_feet / space.width_feet : kind === "Container" ? 1 : 1.45;
    const width = 76 / columns * Math.min(1, Math.max(.45, ratio));
    const height = 76 / rows * Math.min(1, Math.max(.45, 1 / ratio));
    return {
      id: `space:${space.id}`, spaceId: space.id, name: space.name, kind,
      x: (index % columns + .5) * 100 / columns - width / 2,
      y: (Math.floor(index / columns) + .5) * 100 / rows - height / 2,
      w: width, h: height,
    };
  });
}
