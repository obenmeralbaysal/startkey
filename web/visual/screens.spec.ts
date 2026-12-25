import { expect, test } from "@playwright/test";

import { mockPortal } from "./mock";

/** Kritik portal ekranları. Yerleşim bilerek değiştiyse görüntüyü `npm run test:visual:update` ile yenileyin. */
const SCREENS: Array<{ name: string; path: string; ready: string | RegExp; desk?: boolean; signedIn?: boolean }> = [
  { name: "giris", path: "/portal", ready: /Giriş/, signedIn: false },
  { name: "ozet", path: "/portal/office", ready: /Ada/ },
  { name: "portfoyler", path: "/portal/office/portfolios", ready: "₺24.900.000" },
  { name: "portfoy-panosu", path: "/portal/office/portfolios?list=all&scope=all&view=board", ready: "₺24.900.000" },
  { name: "portfoy-detay", path: "/portal/office/portfolios/101", ready: "Örnek deniz manzaralı 3+1 daire" },
  { name: "kisiler", path: "/portal/office/contacts", ready: /Deneme Alıcı/ },
  { name: "talepler", path: "/portal/office/demands", ready: /Deneme Alıcı/ },
  { name: "yeni-talep", path: "/portal/office/demands/new", ready: "Sesli talep girişi" },
  { name: "is-birlikleri", path: "/portal/office/collaborations", ready: "Örnek iş birliği talebi" },
  { name: "ofis-ayarlari", path: "/portal/office/settings/office", ready: "Genel" },
  { name: "merkez-raporlar", path: "/portal/desk/raporlar", ready: "Startkey Deneme", desk: true },
  { name: "merkez-portfoy-raporu", path: "/portal/desk/raporlar?rapor=portfoy", ready: "Dulkadiroğlu", desk: true },
  { name: "merkez-kullanicilar", path: "/portal/desk/ekip/kullanicilar", ready: /Kıdemli danışman/, desk: true },
];

for (const screen of SCREENS) {
  test(screen.name, async ({ page }) => {
    const errors = await mockPortal(page, screen);
    await page.goto(screen.path);
    await expect(page.getByText(screen.ready).filter({ visible: true }).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "yatay taşma").toBe(true);
    await expect(page).toHaveScreenshot(`ekran-${screen.name}.png`, { fullPage: true });
    expect(errors).toEqual([]);
  });
}
