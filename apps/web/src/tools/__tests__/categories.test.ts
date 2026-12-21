import { describe, expect, it } from "vitest";

import {
  categories,
  categoryBySlug,
  categoryOfTool,
  categoryPath,
  landingCategory,
  toolsInCategory,
} from "@/tools/categories";
import { tools } from "@/tools/registry";
import type { ToolMeta } from "@/tools/types";

describe("Categories", () => {
  it("keeps the six agreed Categories in order", () => {
    expect(categories.map((category) => [category.slug, category.title])).toEqual([
      ["dev", "开发工具"],
      ["convert", "转换工具"],
      ["media", "媒体工具"],
      ["life", "生活工具"],
      ["office", "办公工具"],
      ["utility", "实用工具"],
    ]);
  });

  it("gives every Category a unique slug usable as a URL path segment", () => {
    const slugs = categories.map((category) => category.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const category of categories) {
      expect(category.slug, category.title).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it("gives every Category one static Phosphor icon", () => {
    for (const category of categories) {
      expect(category.icon, category.title).toMatch(/^icon-\[ph--[a-z0-9]+(?:-[a-z0-9]+)*\]$/);
    }
  });

  it("puts every Tool in exactly one defined Category", () => {
    const slugs = new Set(categories.map((category) => category.slug));
    for (const tool of tools) {
      expect(slugs.has(tool.category), tool.title).toBe(true);
    }
  });

  it("rejects a Tool with no Category or an unknown one at the type level", () => {
    // @ts-expect-error ToolMeta requires a Category.
    const missing: ToolMeta = {
      slug: "missing-category",
      title: "缺少分类",
      description: "缺少分类的工具。",
    };
    const unknown: ToolMeta = {
      slug: "unknown-category",
      title: "未知分类",
      description: "未知分类的工具。",
      // @ts-expect-error ToolMeta accepts only a defined Category slug.
      category: "unknown",
    };

    expect(missing.category).toBeUndefined();
    expect(unknown.category).toBe("unknown");
  });

  it("returns the Tools of one Category in Registry order", () => {
    expect(toolsInCategory("convert").map((tool) => tool.slug)).toEqual([
      "image-converter",
      "image-to-pdf",
    ]);
    expect(toolsInCategory("media").map((tool) => tool.slug)).toEqual([
      "cover-generator",
      "image-cropper",
    ]);
    expect(toolsInCategory("office").map((tool) => tool.slug)).toEqual(["rich-text-editor"]);
    expect(toolsInCategory("dev")).toEqual([]);
    expect(toolsInCategory("life")).toEqual([]);
    expect(toolsInCategory("utility")).toEqual([]);
  });

  it("builds the Category route from the slug", () => {
    expect(categoryPath("convert")).toBe("/categories/convert");
  });

  it("finds a Tool's Category by slug and nothing for an unknown Tool", () => {
    expect(tools.map((tool) => [tool.slug, categoryOfTool(tool.slug)])).toEqual([
      ["image-converter", "convert"],
      ["cover-generator", "media"],
      ["image-cropper", "media"],
      ["image-to-pdf", "convert"],
      ["rich-text-editor", "office"],
    ]);
    expect(categoryOfTool("no-such-tool")).toBeUndefined();
  });

  it("lands on the first listed Category that holds a Tool, whatever the Tool order", () => {
    expect(categoryPath(landingCategory().slug)).toBe("/categories/convert");
    const officeFirst = [
      ...tools.filter((tool) => tool.category === "office"),
      ...tools.filter((tool) => tool.category !== "office"),
    ];
    expect(landingCategory(officeFirst).slug).toBe("convert");
    expect(landingCategory(tools.filter((tool) => tool.category === "office")).slug).toBe("office");
  });

  it("lands on the first listed Category's empty page when every Category is empty", () => {
    expect(categoryPath(landingCategory([]).slug)).toBe("/categories/dev");
  });

  it("returns no Category for an unknown slug", () => {
    expect(categoryBySlug("no-such-category")).toBeUndefined();
    expect(categoryBySlug("convert")?.title).toBe("转换工具");
  });
});
