import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("English is the default and the Chinese preference survives navigation and reload", async ({
  page,
}) => {
  await page.goto("/");
  const language = page.locator('[data-slot="language-toggle"]');
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  await expect(page).toHaveTitle("The Daydream Post");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Daydream Post");
  await expect(
    page.getByRole("heading", { name: "Photo format crisis at the Foundation" }),
  ).toBeVisible();
  await expect(page.locator('[data-slot="shell-note"]')).toHaveCount(0);
  await expect(language).toHaveText("简体中文");
  await language.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page).toHaveTitle("白日梦邮报");
  await expect(page.getByRole("heading", { name: "基金会照片格式告急" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "分类" })
    .getByRole("link", { name: "媒体工具" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("媒体工具");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await language.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Media");
  await expect(page).toHaveTitle("Media | The Daydream Post");
});

test("all five tools have English controls and no local-running notice", async ({ page }) => {
  const tools = [
    ["image-converter", "Image Converter", "Choose files"],
    ["image-to-pdf", "Images to PDF", "Choose image"],
    ["image-cropper", "Image Cropper", "Choose image"],
    ["cover-generator", "Cover Generator", "Content"],
    ["rich-text-editor", "Rich Text Editor", "Undo"],
  ] as const;
  for (const [slug, title, label] of tools) {
    await page.goto("/tools/" + slug);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
    await expect(
      page
        .getByText(label, { exact: true })
        .or(page.getByRole("button", { name: label, exact: true }))
        .first(),
    ).toBeVisible();
    await expect(page.locator('[data-slot="shell-note"]')).toHaveCount(0);
  }
});

test("switching language preserves an edited cover", async ({ page }) => {
  await page.goto("/tools/cover-generator");
  const text = page.getByRole("textbox", { name: "Left text" });
  await text.fill("My edition");
  await page.locator('[data-slot="language-toggle"]').click();
  await expect(page.getByRole("textbox", { name: "左侧文字" })).toHaveValue("My edition");
  await page.locator('[data-slot="language-toggle"]').click();
  await expect(text).toHaveValue("My edition");
});
