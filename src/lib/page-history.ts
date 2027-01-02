/** Short-lived navigation state, local to this tab and keyed to the actual history entry. */
export type PageSnapshot<T> = { data: T; scrollY: number };
export function createPageHistory(maxEntries = 12) {
  const values = new Map<string, unknown>();
  return {
    read<T>(key: string) { return values.get(key) as PageSnapshot<T> | undefined; },
    write<T>(key: string, value: PageSnapshot<T>) {
      values.delete(key);
      values.set(key, value);
      while (values.size > maxEntries) {
        const first = values.keys().next().value;
        if (first === undefined) break;
        values.delete(first);
      }
    },
  };
}
const pageHistory = createPageHistory();
export function historyEntryKey(location: { href: string; state: { __TSR_key?: string; key?: string } }) {
  return location.state.__TSR_key ?? location.state.key ?? location.href;
}
export function readPageSnapshot<T>(entryKey: string, page: string): PageSnapshot<T> | undefined {
  return typeof window === "undefined" ? undefined : pageHistory.read<T>(page + ":" + entryKey);
}
export function savePageSnapshot<T>(entryKey: string, page: string, snapshot: PageSnapshot<T>) {
  if (typeof window !== "undefined") pageHistory.write(page + ":" + entryKey, snapshot);
}
