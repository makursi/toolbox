import { expect, test, type Page } from "@playwright/test";

import { open } from "./tool-page";

/**
 * The Category pages: what each one names, lists and says when empty, the title
 * and share metadata they carry, the sitemap, and the route an unknown slug
 * falls through to.
 *
 * The strings are spelled out here rather than imported from the Category model,
 * because the gate is the other side of the assertion.
 */

const SITE_NAME = "马库斯的大书箱";
const SITE_DESCRIPTION = "一批单一用途的浏览器小工具。打开就能用。";
const EMPTY = "这个分类还没有工具。";

const CATEGORIES = [
  { slug: "dev", title: "开发工具", tools: [] },
  {
    slug: "convert",
    title: "转换工具",
    tools: [
      { path: "/tools/image-converter", title: "图片格式转换" },
      { path: "/tools/image-to-pdf", title: "图片转 PDF" },
    ],
  },
  {
    slug: "media",
    title: "媒体工具",
    tools: [{ path: "/tools/cover-generator", title: "封面生成器" }],
  },
  { slug: "life", title: "生活工具", tools: [] },
  {
    slug: "office",
    title: "办公工具",
    tools: [{ path: "/tools/rich-text-editor", title: "富文本编辑器" }],
  },
  { slug: "utility", title: "实用工具", tools: [] },
] as const;

const TOOL_PATHS = CATEGORIES.flatMap((category) => category.tools.map((tool) => tool.path));

function main(page: Page) {
  return page.locator('[data-slot="site-main"]');
}

for (const category of CATEGORIES) {
  test(`/categories/${category.slug} lists only its own Tools in Registry order`, async ({
    page,
  }) => {
    await open(page, `/categories/${category.slug}`);

    await expect(
      page.getByRole("heading", { level: 1, name: category.title, exact: true }),
    ).toBeVisible();
    await expect(page).toHaveTitle(`${category.title} | ${SITE_NAME}`);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      SITE_DESCRIPTION,
    );
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      "content",
      SITE_DESCRIPTION,
    );
    await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute(
      "content",
      SITE_DESCRIPTION,
    );

    const cards = main(page).locator('[data-slot="tool-card"]');
    const links = main(page).locator('a[href^="/tools/"]');
    await expect(cards).toHaveCount(category.tools.length);
    await expect(links).toHaveCount(category.tools.length);

    for (const [index, tool] of category.tools.entries()) {
      await expect(cards.nth(index)).toContainText(tool.title);
      await expect(links.nth(index)).toHaveAttribute("href", tool.path);
    }

    await expect(main(page).getByText(EMPTY, { exact: true })).toHaveCount(
      category.tools.length === 0 ? 1 : 0,
    );
  });
}

test("an unknown Category slug shows the 404 page", async ({ page }) => {
  await open(page, "/categories/no-such-category");

  await expect(
    page.getByRole("heading", { level: 1, name: "没有这个页面", exact: true }),
  ).toBeVisible();
  await expect(main(page).locator('[data-slot="tool-card"]')).toHaveCount(0);
});

test("the sitemap lists every Category page beside the Tool pages and the root", async ({
  page,
}) => {
  const response = await page.request.get("/sitemap.xml");
  expect(response.ok()).toBe(true);

  const xml = await response.text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
    const location = match[1];
    if (location === undefined) throw new Error(`the sitemap has an empty <loc>: ${match[0]}`);
    return new URL(location).pathname;
  });

  expect(paths.filter((path) => path.startsWith("/categories/"))).toEqual(
    CATEGORIES.map((category) => `/categories/${category.slug}`),
  );
  for (const path of ["/", ...TOOL_PATHS]) {
    expect(paths).toContain(path);
  }
});
