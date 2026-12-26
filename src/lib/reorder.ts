export function moveSelection<T extends { id: string }>(rows: T[], ids: string[], direction: -1 | 1): T[] {
  const result = [...rows];
  const selected = new Set(ids);
  const indices = direction === -1 ? result.map((_, i) => i) : result.map((_, i) => i).reverse();
  for (const i of indices) {
    const j = i + direction;
    if (selected.has(result[i].id) && j >= 0 && j < result.length && !selected.has(result[j].id)) {
      [result[i], result[j]] = [result[j], result[i]];
    }
  }
  return result;
}

/**
 * Drag-and-drop move: the dragged rows (one, or a whole selection dragged together) take the place of `targetId`.
 * Dragging downwards lands after the target, upwards before it, exactly like dropping on a list.
 */
export function moveTo<T extends { id: string }>(rows: T[], ids: string[], targetId: string): T[] {
  const picked = new Set(ids);
  const targetAt = rows.findIndex((row) => row.id === targetId);
  const firstAt = rows.findIndex((row) => picked.has(row.id));
  if (targetAt < 0 || firstAt < 0 || picked.has(targetId)) return rows;
  const moving = rows.filter((row) => picked.has(row.id));
  const rest = rows.filter((row) => !picked.has(row.id));
  rest.splice(rest.findIndex((row) => row.id === targetId) + (firstAt < targetAt ? 1 : 0), 0, ...moving);
  return rest;
}

export type SlotRect = { x: number; y: number; w: number; h: number };
/**
 * The slot the pointer designates: the one under it, else the nearest one (row first, then column, so the space after the last tile of a
 * row or beside the grid belongs to that row). Every slot takes part, including the dragged one's own, so going back home is seen as such.
 */
export function nearestSlot(rects: Iterable<readonly [string, SlotRect]>, x: number, y: number): string | null {
  let best: string | null = null, bestY = Infinity, bestX = Infinity;
  for (const [id, r] of rects) {
    const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
    const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
    if (dy < bestY || (dy === bestY && dx < bestX)) { best = id; bestY = dy; bestX = dx; }
  }
  return best;
}

/** Offset of the insertion bar from the row box edge so that it sits exactly in the middle of the space between two neighbours. */
export const dropBarOffset = (boxGap: number, thickness = 4) => -(boxGap + thickness) / 2;
