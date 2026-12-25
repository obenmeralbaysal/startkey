import { defineConfig } from "@playwright/test";

/** Görüntü testi: sahte API verisiyle kendi sunucusunu açar, dış adrese gitmez. Kullanım: README «Görüntü testi». */
const port = Number(process.env.VISUAL_PORT ?? 3199);

export default defineConfig({
  testDir: "./visual",
  outputDir: "./visual/.results",
  // Yazı tipleri işletim sistemine göre değişir; onaylı görüntüler sistem başına ayrıdır.
  snapshotPathTemplate: "{testDir}/snapshots/{platform}/{projectName}/{arg}{ext}",
  fullyParallel: true,
  workers: 3,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { outputFolder: "./visual/.report", open: "never" }]],
  timeout: 45_000,
  expect: { timeout: 10_000, toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css", maxDiffPixels: 40, threshold: 0.15, stylePath: "./visual/stable.css" } },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    colorScheme: "light",
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "1280", use: { viewport: { width: 1280, height: 900 } } },
    { name: "390", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `npx next start -H 127.0.0.1 -p ${port}`,
    url: `http://127.0.0.1:${port}/portal`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { UI_GALLERY: "1", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
