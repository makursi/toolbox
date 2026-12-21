import * as React from "react";

const MOBILE_BREAKPOINT = 768;

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isMobile(): boolean {
  return window.innerWidth < MOBILE_BREAKPOINT;
}

function isMobileOnServer(): boolean {
  return false;
}

export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, isMobile, isMobileOnServer);
}
