import { expect, test } from "@playwright/test";

import { CATEGORIES, SITE_NAME, TOOLS, main } from "./site-fixtures";
import { open } from "./tool-page";

test("the Front Page is a permanent address with one lead and every Tool", async ({ page }) => {
  const response = await page.request.get("/", { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  await open(page, "/");
  await expect(page).toHaveTitle(SITE_NAME);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", SITE_NAME);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/白日梦邮报/);
  const entries = main(page).getByRole("link");
  await expect(entries).toHaveCount(TOOLS.length);
  await expect(main(page).getByText("打开工具", { exact: false })).toHaveCount(0);
  await expect(entries.first()).toHaveAttribute("href", TOOLS[0].path);
  for (const tool of TOOLS) {
    const link = entries.filter({ hasText: tool.headline });
    await expect(link).toHaveAttribute("href", tool.path);
    await expect(link.getByRole("heading", { level: 2 })).toHaveText(tool.headline);
    await expect(link).toContainText(tool.story);
    await expect(link.locator("img")).toHaveAttribute("src", tool.path + "/story.jpg");
  }
});

for (const width of [360, 390, 768, 1280]) {
  test.describe(`section navigation at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });
    test("legacy preferences, category links, keyboard navigation and history", async ({
      page,
    }) => {
      await page.addInitScript(() => localStorage.setItem("toolbox-sidebar", "collapsed"));
      await open(page, "/");
      const nav = page.getByRole("navigation", { name: "分类" });
      const links = nav.getByRole("link");
      await expect(links).toHaveText(CATEGORIES.map((section) => section.title));
      for (const [i, section] of CATEGORIES.entries()) {
        await expect(links.nth(i)).toBeVisible();
        await expect(links.nth(i)).toHaveAttribute("href", "/categories/" + section.slug);
      }
      await links.nth(1).press("Enter");
      await expect(page).toHaveURL("/categories/convert");
      await expect(links.nth(1)).toHaveAttribute("aria-current", "page");
      await main(page)
        .getByRole("link", { name: new RegExp(TOOLS[0].headline) })
        .click();
      await expect(page).toHaveURL(TOOLS[0].path);
      await expect(links.nth(1)).toHaveAttribute("aria-current", "page");
      await page.goBack();
      await expect(page).toHaveURL("/categories/convert");
      await page.goForward();
      await expect(page).toHaveURL(TOOLS[0].path);
      await page.getByRole("link", { name: SITE_NAME }).click();
      await expect(page).toHaveURL("/");
      await expect(nav.locator("[aria-current]")).toHaveCount(0);
    });
    test("the missing record has a direct way home", async ({ page }) => {
      await open(page, "/no-such-page");
      await expect(page).toHaveTitle("没有这个页面 | " + SITE_NAME);
      await expect(page.getByRole("banner").getByRole("note")).toHaveCount(0);
      await page.getByRole("link", { name: "回到首页" }).click();
      await expect(page).toHaveURL("/");
    });
    for (const tool of TOOLS) {
      test(tool.title + " has the correct section and language control", async ({ page }) => {
        await open(page, tool.path);
        await expect(page).toHaveTitle(tool.title + " | " + SITE_NAME);
        await expect(
          main(page).getByRole("heading", { level: 1, name: tool.title, exact: true }),
        ).toBeVisible();
        await expect(page.locator('nav [aria-current="page"]')).toHaveAttribute(
          "href",
          "/categories/" + tool.category,
        );
        await expect(page.getByRole("banner").getByRole("note")).toHaveCount(0);
        if (tool.path === "/tools/rich-text-editor")
          await expect(main(page).getByRole("note")).toHaveText("插入的图片上传到本站。");
      });
    }
  });
}
