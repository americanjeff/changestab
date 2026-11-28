// The open diff pane's live-refresh baseline — the client half of the tick's
// disk-vs-held gate (src/index.ts's tick endpoint). The server stats the open
// file every tick and echoes its CURRENT disk mtime; the client declares the
// mtime it holds back next cycle. Without this gate a content-only edit to an
// ALREADY-MODIFIED file moves no tick signature (the change letters and the
// head id stay), so the open pane would sit stale until some other VCS event.
//
// A pure state machine (unit-tested in test/client.test.mjs), so the React
// effect around it stays a thin shell:
//   - the watch is keyed by path: switching the selection drops the previous
//     file's baseline;
//   - the first tick of a newly selected file declares nothing (null) and
//     only ADOPTS the echoed mtime — no change claim, no refresh (only that
//     one first cycle can absorb an edit, and the pane just fetched that
//     content on selection);
//   - an echo for a file that is no longer the watched one is ignored: a
//     selection made mid-flight must not inherit the previous baseline.
export interface OpenWatchState {
  path: string | null;
  mtime: number | null;
}
export interface OpenWatch {
  /** Declare what the next tick should watch: the path and the held mtime. */
  watch(path: string | null): OpenWatchState;
  /** Absorb a tick response. Returns true when the watched file's disk
      content moved (the pane must re-fetch its diff). */
  observe(path: string | null, openFile: "same" | "changed" | undefined, openMtime: unknown): boolean;
}

export function openWatch(): OpenWatch {
  let cur: string | null = null;
  let mtime: number | null = null;
  return {
    watch(path) {
      if (cur !== path) { cur = path; mtime = null; }
      return { path, mtime };
    },
    observe(path, openFile, openMtime) {
      // Nothing watched (no selection, or a snapshot's immutable pane): no
      // baseline to hold, no pane to refresh.
      if (path === null || path !== cur) return false; // stale: the selection moved mid-flight
      mtime = typeof openMtime === "number" ? openMtime : null;
      return openFile === "changed";
    },
  };
}
