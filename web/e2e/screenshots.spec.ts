import { test } from "@playwright/test";

// Review screenshots: every run saves the docs home and the demo, per browser
// project (desktop and phone), to screenshots/. CI uploads them as the
// "screenshots" artifact, and a PR that changes something visible embeds them.
// Add the demo's most telling state (a sort mid-run, a shell with output) here.
const views = [
  { name: "docs", path: "./" },
  { name: "demo", path: "demo/" },
];

for (const view of views) {
  test(`screenshot: ${view.name}`, async ({ page }, info) => {
    await page.goto(view.path);
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `screenshots/${info.project.name}/${view.name}.png` });
  });
}
