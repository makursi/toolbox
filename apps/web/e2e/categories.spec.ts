import { expect, test } from "@playwright/test";

import { CATEGORIES, SITE_DESCRIPTION, SITE_NAME, TOOLS, main } from "./site-fixtures";
import { open } from "./tool-page";

/**
 * The Category pages: what each one names, lists and says when empty, the title
 * and share metadata they carry, the sitemap, and the route an unknown slug
 * falls through to.
 */

const EMPTY = "这个分类还没有工具。";

const CATEGORY_TOOLS = CATEGORIES.map((category) => ({
  ...category,
  tools: TOOLS.filter((tool) => tool.category === category.slug).map((tool) => ({
    path: tool.path,
    headline: tool.headline,
    story: tool.story,
  })),
}));

const TOOL_PATHS = TOOLS.map((tool) => tool.path);

for (const category of CATEGORY_TOOLS) {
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
      await expect(cards.nth(index)).toContainText(tool.headline);
      await expect(cards.nth(index)).toContainText(tool.story);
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

test("the sitemap lists every Category page and every Tool page, and the Front Page", async ({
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

  expect(paths).toEqual([
    "/",
    ...CATEGORIES.map((category) => `/categories/${category.slug}`),
    ...TOOL_PATHS,
  ]);
});
