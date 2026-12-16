/**
 * The sidebar's remembered state: one module owns the key, the attribute and the
 * pre-paint script, so the head script and the toggle cannot drift
 * (`apps/web/docs/design/layout.md`).
 */

export type SidebarState = "expanded" | "collapsed";

export const SIDEBAR_STORAGE_KEY = "toolbox-sidebar";
export const SIDEBAR_ATTRIBUTE = "data-sidebar";

const SIDEBAR_CHANGE_EVENT = "toolbox-sidebar-change";

/**
 * The stored state, or `null` for anything this site never wrote; `null` is the first
 * visit, and the first visit is expanded.
 */
export function parseSidebarState(value: string | null | undefined): SidebarState | null {
  return value === "expanded" || value === "collapsed" ? value : null;
}

/**
 * The script that runs before the first paint; every storage access is inside the
 * `try`, because a browser that refuses storage still gets the expanded sidebar.
 */
export function sidebarStateScript(): string {
  return `try {
  var stored = window.localStorage.getItem(${JSON.stringify(SIDEBAR_STORAGE_KEY)});
  var state = stored === "expanded" || stored === "collapsed" ? stored : "expanded";
  document.documentElement.dataset.sidebar = state;
} catch (error) {
  document.documentElement.dataset.sidebar = "expanded";
}`;
}

/** Notifies subscribers after the attribute has been written. */
export function subscribeSidebarState(onChange: () => void): () => void {
  window.addEventListener(SIDEBAR_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(SIDEBAR_CHANGE_EVENT, onChange);
}

/** Writes the attribute first, so storage is allowed to fail. */
export function applySidebarState(state: SidebarState): void {
  document.documentElement.dataset.sidebar = state;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, state);
  } catch {
    // The attribute is set; the choice simply will not survive the next load.
  }
  window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
}

/** The state in force right now, read off the document's attribute. */
export function currentSidebarState(): SidebarState {
  return document.documentElement.dataset.sidebar === "collapsed" ? "collapsed" : "expanded";
}
