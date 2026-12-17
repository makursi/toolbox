import { expect, test, type Page } from "@playwright/test";

import { CATEGORIES, main, SITE_DESCRIPTION, SITE_NAME, TOOLS } from "./site-fixtures";
import { open } from "./tool-page";

/**
 * The site shell: where the root lands, what the shell note and every Tool page
 * say, the Category navigation every route carries, and the sidebar's desktop
 * state and mobile Sheet.
 */

const SITE_PROMISE = "文件只在这台设备上处理，不上传，也不需要账号。";
const SITE_MARK = "本地运行";
const EDITOR_EXCEPTION = "文档在本机，插入的图片上传到本站。";
const EDITOR_OLD_EXCEPTION =
  "文档留在这台设备上；插入的图片会上传到本站的存储，导出的文件靠它把图片带走。不需要账号。";
const SHIELD_CHECK = '[class*="icon-[ph--shield-check-bold]"]';
const UPLOAD_ICON = '[class*="icon-[ph--cloud-arrow-up-bold]"]';

const LANDING_PATH = "/categories/convert";
const LANDING_TITLE = "转换工具";

const PAGE_TYPES = [LANDING_PATH, "/tools/image-converter", "/no-such-page"] as const;

const DESKTOP_WIDTHS = [768, 1024, 1280, 1440] as const;
const WIDE_BREAKPOINT_WIDTHS = [768, 1280] as const;
const MOBILE_WIDTHS = [360, 375, 390] as const;

const ALL_PATHS = [
  "/",
  ...CATEGORIES.map((category) => `/categories/${category.slug}`),
  ...TOOLS.map((tool) => tool.path),
  "/no-such-page",
] as const;

const SIDEBAR_STATE_ATTRIBUTE = "data-sidebar";
const SIDEBAR_STORAGE_KEY = "toolbox-sidebar";
const SIDEBAR_TOGGLE = "切换分类侧栏";
const SHEET_TITLE = "分类侧栏";
const SHEET_DESCRIPTION = "选择要浏览的分类。";
const SHEET_CLOSE = "关闭分类侧栏";

function shellNote(page: Page) {
  return page.locator('[data-slot="sidebar-footer"] [data-slot="shell-note"]');
}

function categoryNav(page: Page) {
  return page.getByRole("navigation", { name: "分类", exact: true });
}

function categoryLink(page: Page, title: string) {
  return categoryNav(page).getByRole("link", { name: title, exact: true });
}

function sidebarToggle(page: Page) {
  return page.locator('[data-slot="site-sidebar-trigger"]');
}

function sheet(page: Page) {
  return page.getByRole("dialog", { name: SHEET_TITLE, exact: true });
}

async function openSheet(page: Page) {
  await sidebarToggle(page).click();
  await expect(sheet(page)).toBeVisible();
  await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "true");
}

async function expectSheetClosed(page: Page) {
  await expect(sheet(page)).toHaveCount(0);
  await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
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

test("the sidebar note is the 本地运行 mark without the old promise", async ({ page }) => {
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

for (const width of DESKTOP_WIDTHS) {
  test.describe(`the desktop shell at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("shows the trigger, the six Category links and the shell note", async ({ page }) => {
      await open(page, LANDING_PATH);

      await expect(sidebarToggle(page)).toBeVisible();
      await expect(sidebarToggle(page)).toHaveAccessibleName(SIDEBAR_TOGGLE);
      await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "true");
      await expect(shellNote(page)).toBeVisible();
      for (const category of CATEGORIES) {
        const link = categoryLink(page, category.title);
        await expect(link).toBeVisible();
        await expect(link.getByText(category.title, { exact: true })).toBeVisible();
      }
    });
  });
}

for (const width of WIDE_BREAKPOINT_WIDTHS) {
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

for (const width of WIDE_BREAKPOINT_WIDTHS) {
  test.describe(`navigation through the sidebar at ${width}px`, () => {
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

test.describe("the desktop sidebar at 768px", () => {
  test.use({ viewport: { width: 768, height: 900 } });

  test("the header sits inside the main column with the trigger before the wordmark", async ({
    page,
  }) => {
    await open(page, LANDING_PATH);

    const header = main(page).locator('[data-slot="site-header"]');
    await expect(header).toBeVisible();
    await expect(header.locator('[data-slot="site-sidebar-trigger"]')).toBeVisible();
    await expect(page.locator('[data-slot="sidebar"] [data-slot="site-header"]')).toHaveCount(0);

    const order = await header.evaluate((element) => {
      const trigger = element.querySelector('[data-slot="site-sidebar-trigger"]');
      const brand = element.querySelector('a[href="/"]');
      if (trigger === null || brand === null) return false;
      return Boolean(trigger.compareDocumentPosition(brand) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(order).toBe(true);
  });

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

  test("writes no sidebar_state cookie and adds no Ctrl/Cmd+B shortcut", async ({ page }) => {
    await open(page, LANDING_PATH);

    expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain(
      "sidebar_state",
    );

    await page.locator("body").click({ position: { x: 1, y: 1 } });
    await page.keyboard.press("Control+b");
    await page.keyboard.press("Meta+b");

    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
    ).toBeNull();
    expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain(
      "sidebar_state",
    );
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

  test("the stored collapse is ignored below 768px and returns above it", async ({ page }) => {
    await open(page, LANDING_PATH);
    await sidebarToggle(page).click();
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");

    await page.setViewportSize({ width: 767, height: 900 });
    await expect(sidebarToggle(page)).toBeVisible();
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator('[data-slot="site-nav"]')).toHaveCount(0);

    await sidebarToggle(page).click();
    const dialog = sheet(page);
    await expect(dialog).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
    for (const category of CATEGORIES) {
      const link = categoryLink(page, category.title);
      await expect(link).toBeVisible();
      await expect(link.getByText(category.title, { exact: true })).toBeVisible();
      await expect(link).not.toHaveAttribute("title");
    }
    await expect(shellNote(page)).toBeVisible();
    await expect(shellNote(page)).toHaveAccessibleName(SITE_MARK);
    await expect(shellNote(page).getByText(SITE_MARK, { exact: true })).toBeVisible();
    await expect(shellNote(page)).not.toHaveAttribute("title");

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    await page.setViewportSize({ width: 768, height: 900 });
    await expect(sidebarToggle(page)).toBeVisible();
    await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
    for (const category of CATEGORIES) {
      await expect(categoryLink(page, category.title)).toBeVisible();
      await expect(
        categoryLink(page, category.title).getByText(category.title, { exact: true }),
      ).toBeHidden();
    }
  });
});

test("the stored collapse is applied to the document before hydration", async ({ page }) => {
  await page.addInitScript(
    (key) => window.localStorage.setItem(key, "collapsed"),
    SIDEBAR_STORAGE_KEY,
  );
  await page.route(/\/_next\/static\/.*\.js$/, (route) => route.abort());

  await page.goto(LANDING_PATH, { waitUntil: "domcontentloaded" });

  await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
  const sidebar = page.locator('[data-slot="sidebar"] [data-slot="site-nav"]');
  await expect(sidebar).toBeVisible();
  expect(Math.round((await sidebar.boundingBox())?.width ?? 0)).toBe(48);
  for (const category of CATEGORIES) {
    await expect(
      categoryLink(page, category.title).getByText(category.title, { exact: true }),
    ).toBeHidden();
  }
});

for (const width of MOBILE_WIDTHS) {
  test.describe(`the mobile sidebar at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("the header trigger opens the official Sheet and the horizontal Category bar is gone", async ({
      page,
    }) => {
      await open(page, LANDING_PATH);

      await expect(page.locator('[data-slot="site-nav"]')).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "分类", exact: true })).toHaveCount(0);
      await expect(page.locator('[data-slot="shell-note"]')).toHaveCount(0);
      await expect(sidebarToggle(page)).toBeVisible();
      await expect(sidebarToggle(page)).toHaveAccessibleName(SIDEBAR_TOGGLE);
      await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");

      await openSheet(page);
      const dialog = sheet(page);
      const nav = dialog.getByRole("navigation", { name: "分类", exact: true });
      await expect(nav).toBeVisible();

      const links = nav.getByRole("link");
      await expect(links).toHaveCount(CATEGORIES.length);
      for (const [index, category] of CATEGORIES.entries()) {
        const link = links.nth(index);
        await expect(link).toHaveAccessibleName(category.title);
        await expect(link).toHaveAttribute("href", `/categories/${category.slug}`);
        await expect(link.getByText(category.title, { exact: true })).toBeVisible();
        await expect(link.locator('[aria-hidden="true"]')).toHaveCount(1);
      }
      await expect(nav.getByRole("heading")).toHaveCount(0);
      for (const tool of TOOLS) {
        await expect(nav.getByText(tool.title, { exact: true })).toHaveCount(0);
      }
      expect(await nav.innerText()).not.toMatch(/\d/);
      await expect(categoryLink(page, LANDING_TITLE)).toHaveAttribute("aria-current", "page");
    });

    test("the Sheet has a localized accessible title, description and close control", async ({
      page,
    }) => {
      await open(page, LANDING_PATH);
      await openSheet(page);

      const dialog = sheet(page);
      await expect(dialog).toHaveAccessibleName(SHEET_TITLE);
      await expect(dialog).toHaveAccessibleDescription(SHEET_DESCRIPTION);
      await expect(dialog.locator('[data-slot="sheet-title"]')).toHaveText(SHEET_TITLE);
      await expect(dialog.locator('[data-slot="sheet-description"]')).toHaveText(SHEET_DESCRIPTION);
      await expect(dialog.getByRole("button", { name: SHEET_CLOSE, exact: true })).toBeVisible();
      await expect(dialog.locator('[data-slot="sheet-close"]')).toHaveCount(1);
      await expect(dialog.getByText("Close", { exact: true })).toHaveCount(0);
      await expect(dialog.getByText("Sidebar", { exact: true })).toHaveCount(0);
      await expect(dialog.getByText("Displays the mobile sidebar.", { exact: true })).toHaveCount(
        0,
      );
    });

    test("Escape, the close control and the overlay dismiss the Sheet", async ({ page }) => {
      await open(page, LANDING_PATH);

      await openSheet(page);
      await page.keyboard.press("Escape");
      await expectSheetClosed(page);

      await openSheet(page);
      await sheet(page).getByRole("button", { name: SHEET_CLOSE, exact: true }).click();
      await expectSheetClosed(page);

      await openSheet(page);
      await page.mouse.click(width - 8, 450);
      await expectSheetClosed(page);
    });

    test("selecting a Category closes the Sheet and navigates to that Category", async ({
      page,
    }) => {
      await open(page, LANDING_PATH);
      await openSheet(page);

      await categoryLink(page, "媒体工具").click();

      await expect(page).toHaveURL("/categories/media");
      await expect(
        page.getByRole("heading", { level: 1, name: "媒体工具", exact: true }),
      ).toBeVisible();
      await expectSheetClosed(page);

      await openSheet(page);
      await expect(categoryLink(page, "媒体工具")).toHaveAttribute("aria-current", "page");
      await expect(categoryLink(page, "转换工具")).not.toHaveAttribute("aria-current", "page");
    });

    test("the shell note stays in the Sheet footer with the default and editor copy", async ({
      page,
    }) => {
      await open(page, LANDING_PATH);
      await openSheet(page);

      let note = sheet(page).locator('[data-slot="sidebar-footer"] [data-slot="shell-note"]');
      await expect(note).toBeVisible();
      await expect(note).toBeInViewport();
      await expect(note).toHaveAccessibleName(SITE_MARK);
      await expect(note).toHaveText(SITE_MARK);
      await expect(note.locator(SHIELD_CHECK)).toHaveCount(1);
      await expect(note.locator(UPLOAD_ICON)).toHaveCount(0);
      await expect(note).not.toHaveAttribute("title");

      await page.keyboard.press("Escape");
      await expectSheetClosed(page);

      await open(page, "/tools/rich-text-editor");
      await openSheet(page);
      note = sheet(page).locator('[data-slot="sidebar-footer"] [data-slot="shell-note"]');
      await expect(note).toBeVisible();
      await expect(note).toBeInViewport();
      await expect(note).toHaveAccessibleName(EDITOR_EXCEPTION);
      await expect(note).toHaveText(EDITOR_EXCEPTION);
      await expect(note.locator(UPLOAD_ICON)).toHaveCount(1);
      await expect(note.locator(SHIELD_CHECK)).toHaveCount(0);
      await expect(note).not.toHaveAttribute("title");
    });

    test("opening and closing the Sheet is transient and leaves the desktop state and storage alone", async ({
      page,
    }) => {
      await open(page, LANDING_PATH);
      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");
      expect(
        await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
      ).toBeNull();

      await openSheet(page);
      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");
      expect(
        await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
      ).toBeNull();
      expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain(
        "sidebar_state",
      );

      await page.keyboard.press("Escape");
      await expectSheetClosed(page);
      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");
      expect(
        await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
      ).toBeNull();

      await page.locator("body").click({ position: { x: 1, y: 1 } });
      await page.keyboard.press("Control+b");
      await page.keyboard.press("Meta+b");
      await expectSheetClosed(page);
      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "expanded");
      expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain(
        "sidebar_state",
      );
    });

    test("a stored desktop collapse keeps the Sheet's Category labels and shell note readable", async ({
      page,
    }) => {
      await page.addInitScript(
        (key) => window.localStorage.setItem(key, "collapsed"),
        SIDEBAR_STORAGE_KEY,
      );
      await open(page, LANDING_PATH);

      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
      await expect(sidebarToggle(page)).toHaveAttribute("aria-expanded", "false");
      await openSheet(page);

      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
      expect(
        await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
      ).toBe("collapsed");
      for (const category of CATEGORIES) {
        const link = categoryLink(page, category.title);
        await expect(link.getByText(category.title, { exact: true })).toBeVisible();
        await expect(link).toHaveAccessibleName(category.title);
        await expect(link).not.toHaveAttribute("title");
      }
      const note = shellNote(page);
      await expect(note).toBeVisible();
      await expect(note).toHaveAccessibleName(SITE_MARK);
      await expect(note.getByText(SITE_MARK, { exact: true })).toBeVisible();
      await expect(note).not.toHaveAttribute("title");

      await page.keyboard.press("Escape");
      await expectSheetClosed(page);
      await expect(page.locator("html")).toHaveAttribute(SIDEBAR_STATE_ATTRIBUTE, "collapsed");
      expect(
        await page.evaluate((key) => window.localStorage.getItem(key), SIDEBAR_STORAGE_KEY),
      ).toBe("collapsed");
      expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain(
        "sidebar_state",
      );
    });

    test("the header colour-scheme switch still works and the Sheet follows the site tokens", async ({
      page,
    }) => {
      await open(page, LANDING_PATH);
      const toggle = page.locator('[data-slot="site-header"] [data-slot="theme-toggle"]');
      await expect(toggle).toHaveAccessibleName("切换到深色");
      await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "light");

      const sheetFollowsSiteTokens = async () =>
        expect(
          await sheet(page).evaluate((element) => {
            const header = document.querySelector('[data-slot="site-header"]');
            return (
              header !== null &&
              getComputedStyle(element).backgroundColor ===
                getComputedStyle(document.body).backgroundColor &&
              getComputedStyle(element).borderRightColor ===
                getComputedStyle(header).borderBottomColor
            );
          }),
        ).toBe(true);

      await openSheet(page);
      await sheetFollowsSiteTokens();
      await page.keyboard.press("Escape");
      await expectSheetClosed(page);

      await toggle.click();
      await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "dark");
      await expect(toggle).toHaveAccessibleName("切换到浅色");

      await openSheet(page);
      await sheetFollowsSiteTokens();
      await page.keyboard.press("Escape");
      await expectSheetClosed(page);
    });

    test("the keyboard opens the Sheet and focus stays inside it", async ({ page }) => {
      await open(page, LANDING_PATH);
      await sidebarToggle(page).focus();
      await page.keyboard.press("Enter");

      const dialog = sheet(page);
      await expect(dialog).toBeVisible();
      await expect
        .poll(() =>
          page.evaluate(() => {
            const modal = document.querySelector('[role="dialog"]');
            return modal !== null && modal.contains(document.activeElement);
          }),
        )
        .toBe(true);

      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(() => {
          const modal = document.querySelector('[role="dialog"]');
          return modal !== null && modal.contains(document.activeElement);
        }),
      ).toBe(true);

      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    });
  });
}

test.describe("the mobile active Category at 390px", () => {
  test.use({ viewport: { width: 390, height: 900 } });

  test("follows the Category page, the Tool's Category and the 404", async ({ page }) => {
    const expected = [
      ...CATEGORIES.map((category) => ({
        path: `/categories/${category.slug}`,
        title: category.title,
      })),
      ...TOOLS.map((tool) => ({
        path: tool.path,
        title: CATEGORIES.find((category) => category.slug === tool.category)?.title ?? null,
      })),
      { path: "/no-such-page", title: null },
    ];

    for (const { path, title } of expected) {
      await open(page, path);
      await openSheet(page);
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

      await page.keyboard.press("Escape");
      await expectSheetClosed(page);
    }
  });
});
