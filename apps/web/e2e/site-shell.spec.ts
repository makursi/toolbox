import { expect, test, type Page } from "@playwright/test";

import { open } from "./tool-page";

/**
 * The site shell: what the homepage, the footer and every Tool page say, and the
 * Category navigation every route carries.
 *
 * The strings are spelled out here rather than imported from the components or the
 * Registry, because the gate is the other side of the assertion.
 */

const SITE_NAME = "马库斯的大书箱";
const SITE_DESCRIPTION = "一批单一用途的浏览器小工具。打开就能用。";
const SITE_PROMISE = "文件只在这台设备上处理，不上传，也不需要账号。";
const SITE_MARK = "本地运行";
const EDITOR_EXCEPTION = "文档在本机，插入的图片上传到本站。";
const EDITOR_OLD_EXCEPTION =
  "文档留在这台设备上；插入的图片会上传到本站的存储，导出的文件靠它把图片带走。不需要账号。";
const SHIELD_CHECK = '[class*="icon-[ph--shield-check-bold]"]';

const TOOLS = [
  {
    path: "/tools/image-converter",
    category: "convert",
    title: "图片格式转换",
    description: "在 PNG、JPEG、WebP、AVIF 与 BMP 之间批量互转。",
  },
  {
    path: "/tools/cover-generator",
    category: "media",
    title: "封面生成器",
    description: "自由组合文字、图标与背景，导出 1:1、4:3、16:9、21:9 封面。",
  },
  {
    path: "/tools/image-to-pdf",
    category: "convert",
    title: "图片转 PDF",
    description: "把图片按顺序合成一个 PDF，每页一张。",
  },
  {
    path: "/tools/rich-text-editor",
    category: "office",
    title: "富文本编辑器",
    description: "写一份带标题与段落的文档，排版后导出带走。",
  },
] as const;

const CATEGORIES = [
  { slug: "dev", title: "开发工具" },
  { slug: "convert", title: "转换工具" },
  { slug: "media", title: "媒体工具" },
  { slug: "life", title: "生活工具" },
  { slug: "office", title: "办公工具" },
  { slug: "utility", title: "实用工具" },
] as const;

const PAGE_TYPES = ["/", "/categories/convert", "/tools/image-converter", "/no-such-page"] as const;

function main(page: Page) {
  return page.locator('[data-slot="site-main"]');
}

function footer(page: Page) {
  return page.locator('[data-slot="site-footer"]');
}

function categoryNav(page: Page) {
  return page.getByRole("navigation", { name: "分类", exact: true });
}

test("the homepage opens on the site name and the Tool Cards", async ({ page }) => {
  await open(page, "/");

  await expect(page.getByRole("heading", { level: 1, name: SITE_NAME, exact: true })).toBeVisible();
  await expect(main(page).getByText(SITE_DESCRIPTION, { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-slot="tool-card"]')).toHaveCount(TOOLS.length);
  for (const tool of TOOLS) {
    await expect(main(page).getByText(tool.description, { exact: true })).toHaveCount(1);
  }
});

test("the default footer is the 本地运行 mark without the old promise", async ({ page }) => {
  await open(page, "/");

  const line = footer(page);
  await expect(line).toHaveText(SITE_MARK);
  await expect(line.locator('[aria-hidden="true"]')).toHaveCount(1);
  await expect(line.locator(SHIELD_CHECK)).toHaveCount(1);
  await expect(line.getByText(SITE_PROMISE, { exact: true })).toHaveCount(0);
  expect((await line.ariaSnapshot()).trim()).toBe("- contentinfo:\n  - paragraph: 本地运行");
});

test("the editor footer is the short exception and carries no mark", async ({ page }) => {
  await open(page, "/tools/rich-text-editor");

  const line = footer(page);
  await expect(line).toHaveText(EDITOR_EXCEPTION);
  await expect(line.getByText(SITE_MARK, { exact: true })).toHaveCount(0);
  await expect(line.locator(SHIELD_CHECK)).toHaveCount(0);
  await expect(line.getByText(EDITOR_OLD_EXCEPTION, { exact: true })).toHaveCount(0);
});

test("the 404 route keeps the default footer", async ({ page }) => {
  await open(page, "/no-such-page");

  await expect(
    page.getByRole("heading", { level: 1, name: "没有这个页面", exact: true }),
  ).toBeVisible();
  await expect(footer(page)).toHaveText(SITE_MARK);
});

for (const tool of TOOLS) {
  test(`${tool.path} shows its title and not its description`, async ({ page }) => {
    await open(page, tool.path);

    await expect(
      page.getByRole("heading", { level: 1, name: tool.title, exact: true }),
    ).toBeVisible();
    await expect(main(page).getByText(tool.description, { exact: true })).toHaveCount(0);
  });
}

test("every page type carries the 分类 navigation with the six Categories in order", async ({
  page,
}) => {
  for (const path of PAGE_TYPES) {
    await open(page, path);

    const nav = categoryNav(page);
    await expect(nav).toBeVisible();

    const links = nav.getByRole("link");
    await expect(links).toHaveCount(CATEGORIES.length);
    for (const [index, category] of CATEGORIES.entries()) {
      const link = links.nth(index);
      await expect(link).toHaveAccessibleName(category.title);
      await expect(link).toHaveAttribute("href", `/categories/${category.slug}`);
      await expect(link.locator('[aria-hidden="true"]')).toHaveCount(1);
    }

    await expect(nav.getByRole("heading")).toHaveCount(0);
    for (const tool of TOOLS) {
      await expect(nav.getByText(tool.title, { exact: true })).toHaveCount(0);
    }
    expect(await nav.innerText()).not.toMatch(/\d/);
  }
});

for (const width of [1280, 1024]) {
  test.describe(`the active Category at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("follows the Category page, the Tool's Category and the 404", async ({ page }) => {
      const expected = [
        ...CATEGORIES.map((category) => ({
          path: `/categories/${category.slug}`,
          title: category.title,
        })),
        ...TOOLS.map((tool) => ({
          path: tool.path,
          title: CATEGORIES.find((category) => category.slug === tool.category)?.title,
        })),
        { path: "/", title: null },
        { path: "/no-such-page", title: null },
      ];

      for (const { path, title } of expected) {
        await open(page, path);
        const links = await categoryNav(page)
          .locator("a")
          .evaluateAll((anchors) =>
            anchors.map((anchor) => ({
              current: anchor.getAttribute("aria-current"),
              title: (anchor.textContent ?? "").trim(),
            })),
          );

        expect(links).toEqual(
          CATEGORIES.map((category) => ({
            current: category.title === title ? "page" : null,
            title: category.title,
          })),
        );
      }
    });
  });
}

for (const [width, form] of [
  [1280, "sidebar"],
  [1024, "bar"],
] as const) {
  test.describe(`navigation through the ${form} at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const path of PAGE_TYPES) {
      test(`a Category link leads from ${path}`, async ({ page }) => {
        await open(page, path);

        await categoryNav(page).getByRole("link", { name: "媒体工具", exact: true }).click();

        await expect(page).toHaveURL("/categories/media");
        await expect(
          page.getByRole("heading", { level: 1, name: "媒体工具", exact: true }),
        ).toBeVisible();
      });
    }
  });
}

for (const width of [1280, 1024]) {
  test.describe(`the Category navigation at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("shows all six entries", async ({ page }) => {
      await open(page, "/");

      const links = categoryNav(page).getByRole("link");
      await expect(links).toHaveCount(CATEGORIES.length);
      for (let index = 0; index < CATEGORIES.length; index += 1) {
        await expect(links.nth(index)).toBeVisible();
      }
    });
  });
}
