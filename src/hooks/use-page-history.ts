import { useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { historyEntryKey, savePageSnapshot, type PageSnapshot } from "@/lib/page-history";

export function useHistoryEntryKey() {
  return useLocation({ select: historyEntryKey });
}

/** Save before the router changes the scroll position. Restore after the data is rendered. */
export function usePageHistory<T>(entryKey: string, page: string, data: T, restored: PageSnapshot<T> | undefined, ready = true) {
  const router = useRouter();
  const latest = useRef(data);
  latest.current = data;
  const applied = useRef(false);
  useEffect(() => router.subscribe("onBeforeNavigate", event => {
    if (event.fromLocation && historyEntryKey(event.fromLocation) === entryKey && historyEntryKey(event.toLocation) !== entryKey) {
      savePageSnapshot(entryKey, page, { data: latest.current, scrollY: window.scrollY });
    }
  }), [router, entryKey, page]);
  useEffect(() => {
    if (!restored || !ready || applied.current) return;
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => {
        if (applied.current) return;
        applied.current = true;
        window.scrollTo({ top: restored.scrollY, left: 0, behavior: "auto" });
      });
    });
    return () => { window.cancelAnimationFrame(first); if (second) window.cancelAnimationFrame(second); };
  }, [restored, ready]);
}
