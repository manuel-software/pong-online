import { test, expect, type Page } from "@playwright/test";

type G = { scoreLeft: number; scoreRight: number; paddleLeft: { y: number }; paddleRight: { y: number }; puck: { x: number; y: number; speed: number; gravity: number } };
const game = (page: Page) => page.evaluate(() => {
  const g = (window as any).pong.game;
  return { scoreLeft: g.scoreLeft, scoreRight: g.scoreRight, paddleLeft: { y: g.paddleLeft.y }, paddleRight: { y: g.paddleRight.y },
    puck: { x: g.puck.x, y: g.puck.y, speed: g.puck.speed, gravity: g.puck.gravity } } as G;
});

test.beforeEach(async ({ page }) => {
  await page.goto("demo/");
  await expect(page.locator("#court")).toBeVisible();
});

test("the court fits the screen without sideways scroll", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await page.locator("#court").boundingBox();
  expect(box!.width / box!.height).toBeCloseTo(4 / 3, 1);
});

test("the engine scores when the puck passes a paddle", async ({ page }) => {
  await page.evaluate(() => {
    const p = (window as any).pong;
    p.start();
    Object.assign(p.game.puck, { x: 60, y: 520, speed: -5, gravity: 0 });
  });
  await expect.poll(async () => (await game(page)).scoreRight, { timeout: 5000 }).toBe(1);
});

test("the computer moves its paddle toward the puck", async ({ page }) => {
  const before = (await game(page)).paddleRight.y;
  await page.evaluate(() => {
    const p = (window as any).pong;
    p.start();
    Object.assign(p.game.puck, { x: 500, y: 540, speed: 5, gravity: 0 });
  });
  await expect.poll(async () => (await game(page)).paddleRight.y, { timeout: 5000 }).toBeGreaterThan(before + 50);
});

test("W moves your paddle up and Space pauses", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await page.evaluate(() => { const p = (window as any).pong; p.start(); p.game.paddleLeft.y = 300; });
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await game(page)).paddleLeft.y, { timeout: 3000 }).toBeLessThan(250);
  await page.keyboard.up("KeyW");
  await page.keyboard.press("Space");
  await expect(page.locator("#status")).toHaveText("Paused");
  const at = (await game(page)).puck.x;
  await page.waitForTimeout(300);
  expect((await game(page)).puck.x).toBe(at);
});

test("two players: arrows move the right paddle, W and S the left", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await page.getByRole("button", { name: "Two players" }).click();
  await expect(page).toHaveURL(/#mode=friend/);
  await page.evaluate(() => { const p = (window as any).pong; p.start(); p.game.paddleLeft.y = 300; p.game.paddleRight.y = 300; });
  await page.keyboard.down("ArrowUp");
  await expect.poll(async () => (await game(page)).paddleRight.y, { timeout: 3000 }).toBeLessThan(250);
  await page.keyboard.up("ArrowUp");
  expect((await game(page)).paddleLeft.y).toBe(300);
});

test("touch: holding low on your half moves your paddle down", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch");
  await page.evaluate(() => { (window as any).pong.game.paddleLeft.y = 100; });
  const box = (await page.locator("#court").boundingBox())!;
  await page.evaluate(({ x, y }) => {
    const c = document.getElementById("court")!;
    const t = new Touch({ identifier: 1, target: c, clientX: x, clientY: y });
    c.dispatchEvent(new TouchEvent("touchstart", { touches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
  }, { x: box.x + box.width * 0.1, y: box.y + box.height * 0.9 });
  await expect.poll(async () => (await game(page)).paddleLeft.y, { timeout: 3000 }).toBeGreaterThan(300);
});

test("first to 10 wins", async ({ page }) => {
  await page.evaluate(() => {
    const p = (window as any).pong;
    p.start();
    p.game.scoreRight = 9;
    Object.assign(p.game.puck, { x: 60, y: 520, speed: -5, gravity: 0 });
  });
  await expect(page.locator("#status")).toHaveText("The computer wins.", { timeout: 5000 });
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
});

test("link preview tags", async ({ page }) => {
  for (const p of ["og:title", "og:description", "og:image", "og:image:alt"]) {
    await expect(page.locator(`meta[property="${p}"]`)).toHaveAttribute("content", /.+/);
  }
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
});
