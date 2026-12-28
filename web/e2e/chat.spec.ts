import { test, expect, type Page } from "@playwright/test";

const say = async (page: Page, text: string) => {
  await page.getByLabel("Message").fill(text);
  await page.getByLabel("Message").press("Enter");
};
const log = (page: Page) => page.locator("#chat .log");

test.beforeEach(async ({ page }) => {
  await page.goto("demo/");
  await expect(log(page)).toContainText("welcome to #lounge");
});

test("the room talks, and the owner and admins carry their prefix", async ({ page }) => {
  await expect(log(page)).toContainText("<@ana> welcome! type /help", { timeout: 6000 });
  await expect(log(page)).toContainText("sam invited kai to a game of pong", { timeout: 8000 });
  await say(page, "hello");
  await expect(log(page)).toContainText("<guest> hello");
});

test("/help lists the commands only to you", async ({ page }) => {
  await say(page, "/help");
  await expect(log(page)).toContainText("/kick 'username' - Kicks user.");
  await say(page, "/nope");
  await expect(log(page)).toContainText("/nope command doesn't exist");
});

test("room commands check privileges", async ({ page }) => {
  await say(page, "/kick kai");
  await expect(log(page)).toContainText("you need to be the owner or an admin to kick another user");
  await say(page, "/leave");
  await expect(log(page)).toContainText("you cannot leave #lounge");
  await say(page, "can I be admin?");
  await expect(log(page)).toContainText("the user guest has been added as an admin", { timeout: 4000 });
  await say(page, "/mute noor 30");
  await expect(log(page)).toContainText("* noor has been muted for 30 seconds by guest");
  await say(page, "/kick ana");
  await expect(log(page)).toContainText("you can't kick the owner of the room");
});

test("/block hides a user's messages", async ({ page }) => {
  await expect(log(page)).toContainText("<kai> anyone up for a game?", { timeout: 4000 });
  await say(page, "/block kai");
  await expect(log(page)).toContainText("user kai is now blocked");
  await expect(log(page)).not.toContainText("<kai>");
});

test("/msg opens a direct conversation that answers", async ({ page }) => {
  await say(page, "/msg kai hey");
  await expect(page.getByRole("tab", { name: "kai" })).toHaveAttribute("aria-selected", "true");
  await expect(log(page)).toContainText("<guest> hey");
  await expect(log(page)).toContainText("type /invite kai in #lounge", { timeout: 4000 });
});

test("an /invite starts a match against that person", async ({ page }) => {
  await say(page, "/invite kai");
  await expect(log(page)).toContainText("guest invited kai to a game of pong");
  await log(page).getByRole("button", { name: "Play" }).click();
  await expect(page.locator("#status")).toHaveText(/You vs kai/);
  await page.evaluate(() => {
    const p = (window as any).pong;
    p.game.scoreRight = 9;
    Object.assign(p.game.puck, { x: 60, y: 520, speed: -5, gravity: 0 });
  });
  await expect(page.locator("#status")).toHaveText("kai wins.", { timeout: 5000 });
  await expect(log(page)).toContainText("<kai> gg! 10 to 0, rematch?", { timeout: 4000 });
});

test("typing in the chat doesn't move the paddle", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await page.evaluate(() => { const p = (window as any).pong; p.start(); p.game.paddleLeft.y = 300; });
  await page.getByLabel("Message").fill("wwwwssss");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).pong.game.paddleLeft.y)).toBe(300);
});
