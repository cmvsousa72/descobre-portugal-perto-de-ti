export type MapViewport = { lat: number; lng: number; zoom: number };
/** Render batches on animation frames; cancellation guarantees old batches cannot reappear. */
export function renderMapBatches<T>(items: readonly T[], add: (batch: T[]) => void, schedule: (callback: () => void) => number, cancel: (id: number) => void, size = 180, done?: () => void): () => void {
  let index = 0;
  let active = true;
  let pending: number | null = null;
  const next = () => {
    if (!active) return;
    pending = null;
    const batch = items.slice(index,index+size);
    if (batch.length) add(batch);
    index += batch.length;
    if (index < items.length) pending = schedule(next);
    else done?.();
  };
  if (items.length) pending = schedule(next);
  else done?.();
  return () => { active = false; if (pending !== null) cancel(pending); };
}

/** A map is a navigation control as well as a result view: never replace it with a list state. */
export function homeResultsLayout(mode: "list" | "map" | "split", pending: boolean, failed: boolean, visible: number, nearby: number) {
  if (mode !== "list") return mode;
  if (failed && visible === 0) return "list-error";
  if (pending) return "list-loading";
  if (visible === 0 && nearby === 0) return "list-empty";
  return "list";
}
