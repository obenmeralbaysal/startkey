import { expect, test, type Page } from "@playwright/test";

import { mockPortal } from "./mock";

async function open(page: Page, query = "") {
  const errors = await mockPortal(page);
  await page.goto(`/portal/ui-gallery${query}`);
  await page.waitForLoadState("networkidle");
  return errors;
}

for (const part of ["header", "buttons", "fields", "tabs", "data", "list", "states"]) {
  test(`parça: ${part}`, async ({ page }) => {
    const errors = await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "yatay taşma").toBe(true);
    await expect(page.locator(`[data-part=${part}]`)).toHaveScreenshot(`parca-${part}.png`);
    expect(errors).toEqual([]);
  });
}

test("aranabilir seçim", async ({ page }) => {
  await open(page);
  const trigger = page.getByRole("button", { name: /^İl İstanbul$/ });
  await trigger.click();
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options.first()).toHaveText("Ankara");
  await page.getByRole("combobox", { name: "Ara…" }).fill("sanli");
  await expect(options).toHaveText(["Şanlıurfa"]);
  await page.getByRole("combobox", { name: "Ara…" }).fill("yok");
  await expect(page.getByText("Sonuç bulunamadı")).toBeVisible();
  await page.getByRole("combobox", { name: "Ara…" }).fill("a");
  await expect(page.locator("[data-part=fields]")).toHaveScreenshot("acik-secim.png");
  await page.getByRole("combobox", { name: "Ara…" }).press("ArrowDown");
  await page.getByRole("combobox", { name: "Ara…" }).press("Enter");
  await expect(page.getByRole("button", { name: /^İl Antalya$/ })).toBeFocused();
  await page.getByRole("button", { name: "Seçimi temizle" }).click();
  await expect(page.getByRole("button", { name: /^İl Seçin$/ })).toBeVisible();
});

test("fiyat yazımı imleci korur", async ({ page }) => {
  await open(page);
  const price = page.getByLabel("Fiyat", { exact: true });
  await expect(price).toHaveValue("8.250.000");
  await price.fill("1234567");
  await expect(price).toHaveValue("1.234.567");
  await price.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 1));
  await price.press("9");
  await expect(price).toHaveValue("19.234.567");
  expect(await price.evaluate((node: HTMLInputElement) => node.selectionStart)).toBe(2);
  await price.fill("999");
  await expect(page.getByText("Fiyat çok düşük görünüyor.")).toBeVisible();
});

test("sekme ve sayfalama klavyeyle çalışır", async ({ page }) => {
  await open(page);
  await page.getByRole("tab", { name: /Tümü/ }).first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Satılık/ }).first()).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Sonraki" }).first().click();
  await expect(page.locator("[data-part=data]")).toContainText("7");
});

for (const [name, button, file] of [["pencere", "Pencere aç", "pencere"], ["yan pencere", "Yan pencere aç", "yan-pencere"], ["silme onayı", "Kaydı sil", "silme-onayi"]] as const) {
  test(name, async ({ page }) => {
    await open(page);
    const opener = page.getByRole("button", { name: button, exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(page).toHaveScreenshot(`${file}.png`);
    for (let index = 0; index < 12; index += 1) await page.keyboard.press("Tab");
    expect(await dialog.evaluate((node) => node.contains(document.activeElement)), "odak pencerede kalır").toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

for (const [lang, next] of [["en", "Next"], ["de", "Weiter"]] as const) {
  test(`metinler: ${lang}`, async ({ page }) => {
    await open(page, `?lang=${lang}`);
    await expect(page.getByRole("button", { name: next }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Sonraki" })).toHaveCount(0);
  });
}
