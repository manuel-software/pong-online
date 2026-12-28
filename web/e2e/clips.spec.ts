import { test } from "@playwright/test";

// Short demo clips: a few seconds of the demo doing its thing, recorded by
// Playwright (WebM), converted in CI to a muted MP4 loop plus a poster frame
// (see workflows/pages.yml). Smaller and sharper than a GIF, and it comes from
// the same run as the tests, so it never drifts from the real demo.
// Only record a clip when motion explains the project (a sort running, a
// fractal zooming, bits flying); a still screenshot is enough otherwise.
// Edit `play` to drive the demo; keep the whole clip under 8 seconds.
const clips: { name: string; path: string; play: (page: import("@playwright/test").Page) => Promise<void> }[] = [
  {
    name: "demo",
    path: "demo/",
    play: async (page) => {
      // The room talks, you invite kai from the chat and the match starts.
      await page.waitForTimeout(2200);
      await page.getByLabel("Message").pressSequentially("/invite kai", { delay: 60 });
      await page.getByLabel("Message").press("Enter");
      await page.waitForTimeout(900);
      await page.locator("#chat .log").getByRole("button", { name: "Play" }).click();
      await page.waitForTimeout(3600);
    },
  },
];

test.use({ video: { mode: "on", size: { width: 1280, height: 720 } }, viewport: { width: 1280, height: 720 } });

for (const clip of clips) {
  test(`clip: ${clip.name}`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "one clip per view, desktop only");
    await page.goto(clip.path);
    await page.waitForLoadState("networkidle");
    await clip.play(page);
    const video = page.video();
    await page.close();
    await video?.saveAs(`clips/${clip.name}.webm`);
  });
}
