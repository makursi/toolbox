import { describe, expect, it } from "vitest";

import {
  parseSidebarState,
  SIDEBAR_ATTRIBUTE,
  SIDEBAR_STORAGE_KEY,
  sidebarStateScript,
} from "@/components/site-nav/sidebar-state";

/**
 * The remembered sidebar state's pure rule and the two strings that tie it to the
 * document; the toggle in a real browser is the gate's
 * (`apps/web/e2e/site-shell.spec.ts`).
 */
describe("parseSidebarState", () => {
  it("reads the two states this site stores", () => {
    expect(parseSidebarState("expanded")).toBe("expanded");
    expect(parseSidebarState("collapsed")).toBe("collapsed");
  });

  it("answers null for anything else, so the sidebar opens expanded", () => {
    for (const value of [null, undefined, "", "true", "Collapsed", "open"]) {
      expect(parseSidebarState(value)).toBeNull();
    }
  });
});

describe("sidebarStateScript", () => {
  const script = sidebarStateScript();

  it("carries this site's key and the attribute the stylesheet reads", () => {
    expect(script).toContain(SIDEBAR_STORAGE_KEY);
    expect(script).toContain("document.documentElement.dataset.sidebar");
    expect(SIDEBAR_ATTRIBUTE).toBe("data-sidebar");
  });

  it("defaults to expanded, including when storage throws", () => {
    expect(script).toContain('"expanded"');
    expect(script).toContain("catch");
  });
});
