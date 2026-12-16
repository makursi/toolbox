import { expect, test, type Page } from "@playwright/test";

import { open } from "./tool-page";

/**
 * The site shell: where the root lands, what the shell note and every Tool page
 * say, and the Category navigation every route carries.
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
const UPLOAD_ICON = '[class*="icon-[ph--cloud-arrow-up-bold]"]';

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

const LANDING_PATH = "/categories/convert";
const LANDING_TITLE = "转换工具";

const PAGE_TYPES = [LANDING_PATH, "/tools/image-converter", "/no-such-page"] as const;

const ALL_PATHS = [
  "/",
  ...CATEGORIES.map((category) => `/categories/${category.slug}`),
  ...TOOLS.map((tool) => tool.path),
  "/no-such-page",
] as const;

const SIDEBAR_STATE_ATTRIBUTE = "data-sidebar";
const SIDEBAR_STORAGE_KEY = "toolbox-sidebar";
const SIDEBAR_TOGGLE = "切换分类侧栏";

function main(page: Page) {
  return page.locator('[data-slot="site-main"]');
}

function shellNote(page: Page) {
  return page.locator('[data-slot="site-nav"] [data-slot="shell-note"]');
}

function categoryNav(page: Page) {
  return page.getByRole("navigation", { name: "分类", exact: true });
}

function categoryLink(page: Page, title: string) {
  return categoryNav(page).getByRole("link", { name: title, exact: true });
}

function sidebarToggle(page: Page) {
  return page.getByRole("button", { name: SIDEBAR_TOGGLE, exact: true });
}

test("the root lands on the landing Category page with its name as the only h1", async ({
  page,
}) => {
  await open(page, "/");

  await expect(page).toHaveURL(LANDING_PATH);
  await expect(page).toHaveTitle(`${LANDING_TITLE} | ${SITE_NAME}`);
  await expect(
    page.getByRole("heading", { level: 1, name: LANDING_TITLE, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: SITE_NAME })).toHaveCount(0);
  await expect(main(page).getByText(SITE_DESCRIPTION, { exact: true })).toHaveCount(0);
  await expect(main(page).getByText("还没有工具。", { exact: true })).toHaveCount(0);
  await expect(main(page).locator('[data-slot="tool-card"]')).toHaveCount(2);
  await expect(categoryNav(page)).toBeVisible();
});

test("the root answers a direct request with a redirect to the landing Category", async ({
  page,
}) => {
  const response = await page.request.get("/", { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  const location = response.headers()["location"];
  expect(location).toBeDefined();
  expect(new URL(location ?? "/", "http://127.0.0.1").pathname).toBe(LANDING_PATH);
});

test("every route carries neither a footer element nor a contentinfo landmark", async ({
  page,
}) => {
  for (const path of ALL_PATHS) {
    await open(page, path);

    await expect(page.locator("footer"), path).toHaveCount(0);
    await expect(page.getByRole("contentinfo"), path).toHaveCount(0);
    await expect(page.locator('[data-slot="site-footer"]'), path).toHaveCount(0);
  }
});

test("the wide sidebar note is the 本地运行 mark without the old promise", async ({ page }) => {
  await open(page, LANDING_PATH);

  const note = shellNote(page);
  await expect(note).toBeVisible();
  await expect(note).toHaveJSProperty("tagName", "P");
  await expect(note).toHaveAccessibleName(SITE_MARK);
  await expect(note).toHaveText(SITE_MARK);
  await expect(page.getByRole("note", { name: SITE_MARK, exact: true })).toBeVisible();
  await expect(note.locator("[aria-hidden=true]")).toHaveCount(2);
  await expect(note.locator(SHIELD_CHECK)).toHaveCount(1);
  await expect(note.locator(UPLOAD_ICON)).toHaveCount(0);
  await expect(note.getByText(SITE_PROMISE, { exact: true })).toHaveCount(0);
  await expect(note).not.toHaveAttribute("title");
});

test("the editor shell note is the short exception with its own icon", async ({ page }) => {
  await open(page, "/tools/rich-text-editor");

  const note = shellNote(page);
  await expect(note).toBeVisible();
  await expect(note).toHaveAccessibleName(EDITOR_EXCEPTION);
  await expect(note).toHaveText(EDITOR_EXCEPTION);
  await expect(note.locator(UPLOAD_ICON)).toHaveCount(1);
  await expect(note.locator(SHIELD_CHECK)).toHaveCount(0);
  await expect(note.getByText(SITE_MARK, { exact: true })).toHaveCount(0);
  await expect(note.getByText(EDITOR_OLD_EXCEPTION, { exact: true })).toHaveCount(0);
  await expect(note).not.toHaveAttribute("title");
});

test("the 404 route keeps its exit button, content and title in the shell", async ({ page }) => {
  await open(page, "/no-such-page");

  await expect(page).toHaveTitle(`没有这个页面 | ${SITE_NAME}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "没有这个页面", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("你打开的地址不在这里。可能是链接写错了，也可能是这个页面已经不存在了。", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "回到首页", exact: true })).toHaveAttribute(
    "href",
    "/",
  );
  await expect(categoryNav(page)).toBeVisible();
});

test("the 404 route keeps the default shell note", async ({ page }) => {
  await open(page, "/no-such-page");

  const note = shellNote(page);
  await expect(note).toBeVisible();
  await expect(note).toHaveAccessibleName(SITE_MARK);
  await expect(note).toHaveText(SITE_MARK);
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

test("Tool pages have no 返回首页 row and the wordmark still links to the root", async ({
  page,
}) => {
  for (const tool of TOOLS) {
    await open(page, tool.path);

    await expect(main(page).getByText("返回首页", { exact: true })).toHaveCount(0);
    await expect(main(page).getByRole("link", { name: "返回首页" })).toHaveCount(0);
    await expect(
      page.locator('[data-slot="site-header"]').getByRole("link", { name: SITE_NAME, exact: true }),
    ).toHaveAttribute("href", "/");
  }
});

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
      await open(page, LANDING_PATH);

      const links = categoryNav(page).getByRole("link");
      await expect(links).toHaveCount(CATEGORIES.length);
      for (let index = 0; index < CATEGORIES.length; index += 1) {
        await expect(links.nth(index)).toBeVisible();
      }
    });
  });
}

test.describe("the wide sidebar rail at 1280px", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("the first visit is expanded, with the toggle's name and state", async ({ page }) => {
    await open(page, LANDING_PATH);

    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");
    await expect(sidebarToggle(page)).toHaveAccessibleName(SIDEBAR_TOGGLE);
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "true");
    for (const category of CATEGORIES) {
      const link = categoryLink(page, category.title);
      await expect(link).toBeVisible();
      await expect(link.getByText(category.title, { exact: true })).toBeVisible();
    }
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
    ).toBeNull();
  });

  test("the toggle collapses to the rail and the state survives a reload", async ({ page }) => {
    await open(page, LANDING_PATH);

    await sidebarToggle(page).click();
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
    await expect(sidebarToggle(page)).toBeVisible();
    await expect(sidebarToggle(page)).toHaveAccessibleName(SIDEBAR_TOGGLE);

    for (const category of CATEGORIES) {
      const link = categoryLink(page, category.title);
      await expect(link).toBeVisible();
      await expect(link).toHaveAccessibleName(category.title);
      await expect(link).toHaveAttribute("title", category.title);
      await expect(link.getByText(category.title, { exact: true })).toBeHidden();
      await expect(link.locator('[aria-hidden="true"]')).toBeVisible();
    }

    await expect(categoryLink(page, LANDING_TITLE)).toHaveAttribute("aria-current", "page");
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
    ).toBe("collapsed");
    await expect(shellNote(page)).toHaveAttribute("title", SITE_MARK);
    await expect(shellNote(page)).toHaveAccessibleName(SITE_MARK);
    await expect(shellNote(page).getByText(SITE_MARK, { exact: true })).toBeHidden();

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(shellNote(page)).toHaveAttribute("title", SITE_MARK);
    await expect(shellNote(page)).toHaveAccessibleName(SITE_MARK);
    await expect(shellNote(page).locator(SHIELD_CHECK)).toBeVisible();
    await expect(shellNote(page).getByText(SITE_MARK, { exact: true })).toBeHidden();
    for (const category of CATEGORIES) {
      const link = categoryLink(page, category.title);
      await expect(link).toHaveAccessibleName(category.title);
      await expect(link).toHaveAttribute("title", category.title);
      await expect(link.getByText(category.title, { exact: true })).toBeHidden();
    }
  });

  test("the shell note collapses to its icon and expanding shows the sentence", async ({
    page,
  }) => {
    await open(page, LANDING_PATH);

    const note = shellNote(page);
    await expect(note.getByText(SITE_MARK, { exact: true })).toBeVisible();
    await expect(note).not.toHaveAttribute("title");

    await sidebarToggle(page).click();
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(note).toHaveAccessibleName(SITE_MARK);
    await expect(note).toHaveAttribute("title", SITE_MARK);
    await expect(note.locator(SHIELD_CHECK)).toBeVisible();
    await expect(note.getByText(SITE_MARK, { exact: true })).toBeHidden();

    await sidebarToggle(page).click();
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(note).toHaveAccessibleName(SITE_MARK);
    await expect(note).not.toHaveAttribute("title");
    await expect(note.getByText(SITE_MARK, { exact: true })).toBeVisible();
  });

  test("the editor shell note collapses to its own icon with the exception as title", async ({
    page,
  }) => {
    await open(page, "/tools/rich-text-editor");

    const note = shellNote(page);
    await expect(note.locator(UPLOAD_ICON)).toBeVisible();
    await expect(note.getByText(EDITOR_EXCEPTION, { exact: true })).toBeVisible();
    await expect(note).not.toHaveAttribute("title");

    await sidebarToggle(page).click();
    await expect(note).toHaveAccessibleName(EDITOR_EXCEPTION);
    await expect(note).toHaveAttribute("title", EDITOR_EXCEPTION);
    await expect(note.locator(UPLOAD_ICON)).toBeVisible();
    await expect(note.locator(SHIELD_CHECK)).toHaveCount(0);
    await expect(note.getByText(EDITOR_EXCEPTION, { exact: true })).toBeHidden();

    await sidebarToggle(page).click();
    await expect(note).not.toHaveAttribute("title");
    await expect(note.getByText(EDITOR_EXCEPTION, { exact: true })).toBeVisible();
  });

  test("a collapsed entry goes straight to its Category, still collapsed and marked", async ({
    page,
  }) => {
    await open(page, LANDING_PATH);
    await sidebarToggle(page).click();
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");

    await categoryLink(page, "媒体工具").click();

    await expect(page).toHaveURL("/categories/media");
    await expect(
      page.getByRole("heading", { level: 1, name: "媒体工具", exact: true }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(categoryLink(page, "媒体工具")).toHaveAttribute("aria-current", "page");
    await expect(
      categoryLink(page, "媒体工具").getByText("媒体工具", { exact: true }),
    ).toBeHidden();
  });

  test("the stored collapse is ignored below 1280px and returns above it", async ({ page }) => {
    await open(page, LANDING_PATH);
    await sidebarToggle(page).click();
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");

    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(sidebarToggle(page)).toHaveCount(0);
    for (const category of CATEGORIES) {
      await expect(
        categoryLink(page, category.title).getByText(category.title, { exact: true }),
      ).toBeVisible();
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(sidebarToggle(page)).toBeVisible();
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
    for (const category of CATEGORIES) {
      await expect(
        categoryLink(page, category.title).getByText(category.title, { exact: true }),
      ).toBeHidden();
    }
  });
});

test.describe("the narrow Category bar at 1024px", () => {
  test.use({ viewport: { width: 1024, height: 900 } });

  test("has no toggle and keeps each icon with its name", async ({ page }) => {
    await open(page, LANDING_PATH);

    await expect(sidebarToggle(page)).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");
    for (const category of CATEGORIES) {
      const link = categoryLink(page, category.title);
      await expect(link).toBeVisible();
      await expect(link).toHaveAccessibleName(category.title);
      await expect(link.getByText(category.title, { exact: true })).toBeVisible();
      await expect(link.locator('[aria-hidden="true"]')).toBeVisible();
    }
  });
});

for (const width of [1279, 1024, 768]) {
  test.describe(`the shell note below 1280px at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("shows neither the default line nor the editor exception", async ({ page }) => {
      for (const path of [LANDING_PATH, "/tools/rich-text-editor", "/no-such-page"]) {
        await open(page, path);
        await expect(shellNote(page)).toBeHidden();
        await expect(page.locator("footer")).toHaveCount(0);
      }

      await open(page, LANDING_PATH);
      await expect(page.getByText(SITE_MARK, { exact: true })).toBeHidden();

      await open(page, "/tools/rich-text-editor");
      await expect(page.getByText(EDITOR_EXCEPTION, { exact: true })).toBeHidden();
      await expect(page.getByText(SITE_MARK, { exact: true })).toBeHidden();
    });
  });
}
