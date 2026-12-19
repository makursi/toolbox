import { useSyncExternalStore } from "react";

const DESKTOP_WORKBENCH_QUERY = "(min-width: 1280px)";

function subscribeToDesktopWorkbench(onChange: () => void): () => void {
  const query = window.matchMedia(DESKTOP_WORKBENCH_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isDesktopWorkbench(): boolean {
  return window.matchMedia(DESKTOP_WORKBENCH_QUERY).matches;
}

function isDesktopWorkbenchOnServer(): boolean {
  return false;
}

/** True at 1280px and wider; false during server rendering. */
export function useDesktopWorkbench(): boolean {
  return useSyncExternalStore(
    subscribeToDesktopWorkbench,
    isDesktopWorkbench,
    isDesktopWorkbenchOnServer,
  );
}
