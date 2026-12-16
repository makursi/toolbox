/**
 * The sidebar's remembered state: the storage key, the `data-sidebar` attribute and the
 * pre-paint script (`apps/web/docs/design/layout.md`).
 */

export type SidebarState = "expanded" | "collapsed";

const SIDEBAR_STORAGE_KEY = "toolbox-sidebar";

const SIDEBAR_CHANGE_EVENT = "toolbox-sidebar-change";

/** The pre-paint script the head runs (`apps/web/docs/design/layout.md`). */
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

/** Writes the attribute before storage. */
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
