// Browser front end for the team's pong engine. The engine is ../../engine,
// imported as is: the server (../../server) ran one Pong per match and
// streamed its state over a socket; here the page runs it directly. Drawing
// follows the original Vue canvas component.
import { Pong } from "../../engine/lib";
import { Side, Direction } from "../../engine/types";
import { GameStatus } from "../../engine/game-status";
import { mountChat } from "./chat-ui";

type Mode = "computer" | "friend";

const W = 800, H = 600;
const canvas = document.getElementById("court") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const statusEl = document.getElementById("status")!;
const playBtn = document.getElementById("play") as HTMLButtonElement;
const modeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-mode]"));

let mode: Mode = (new URLSearchParams(location.hash.slice(1)).get("mode") as Mode) === "friend" ? "friend" : "computer";
let game = new Pong(mode === "computer");
let paused = true;
let ended = false;
// Set when a match comes from a chat invite: the computer plays that person.
let opponent: string | null = null;

// Same drawing as the original canvas component: dashed centre line, scores
// in Arial, white puck and paddles on a grey court.
function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#424242";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  for (let i = 10; i < H; i += 24) ctx.fillRect(W / 2 - 2, i, 2, 8);
  const fontSize = W / 15;
  ctx.font = `${fontSize}px Arial`;
  ctx.fillText(String(game.scoreLeft), W / 2 - fontSize - fontSize / 4, fontSize);
  ctx.fillText(String(game.scoreRight), W / 2 + fontSize - fontSize / 4, fontSize);
  for (const r of [game.puck, game.paddleLeft, game.paddleRight]) ctx.fillRect(r.x, r.y, r.width, r.height);
}

function setStatus(text: string) { statusEl.textContent = text; }

function start() {
  if (ended) reset();
  paused = false;
  // The engine paces itself from its creation time; skip the paused time.
  game.frameCount = Math.floor(game.getTimestamp() * game.FPS);
  game.setGameStatus(GameStatus.PLAYING);
  playBtn.textContent = "Pause";
  setStatus("");
}

function pause() {
  paused = true;
  game.setGameStatus(GameStatus.SUSPENDED);
  playBtn.textContent = "Play";
  setStatus("Paused");
}

function reset() {
  game = new Pong(mode === "computer");
  game.setGameStatus(GameStatus.SUSPENDED);
  ended = false;
  paused = true;
  playBtn.textContent = "Play";
  setStatus(mode === "computer" ? "You are on the left. First to 10." : "Left: W and S. Right: arrow keys. First to 10.");
  draw();
}

function setMode(m: Mode) {
  mode = m;
  opponent = null;
  history.replaceState(null, "", m === "friend" ? "#mode=friend" : location.pathname);
  for (const b of modeBtns) b.setAttribute("aria-pressed", String(b.dataset.mode === m));
  reset();
}

function loop() {
  if (!paused && !ended) {
    game.update();
    if (game.gameStatus === GameStatus.FINISHED) {
      ended = true;
      const left = game.scoreLeft > game.scoreRight;
      const them = opponent ?? "The computer";
      setStatus(mode === "computer" ? (left ? "You win!" : `${them} wins.`) : (left ? "Left wins!" : "Right wins!"));
      if (opponent) { chatApi.crowd.result(opponent, game.scoreLeft, game.scoreRight); opponent = null; }
      playBtn.textContent = "Play again";
    }
  }
  draw();
  requestAnimationFrame(loop);
}

// Keyboard: the server read ArrowUp and ArrowDown for each player's own
// paddle. On one keyboard, the left player uses W and S.
const held: Record<string, boolean> = {};
function applyKeys() {
  const dir = (up: boolean, down: boolean) => (up ? Direction.UP : down ? Direction.DOWN : null);
  if (mode === "computer") {
    game.input(Side.Left, dir(held.KeyW || held.ArrowUp, held.KeyS || held.ArrowDown) as Direction);
  } else {
    game.input(Side.Left, dir(held.KeyW, held.KeyS) as Direction);
    game.input(Side.Right, dir(held.ArrowUp, held.ArrowDown) as Direction);
  }
}
addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).closest?.("input, textarea")) return;
  if (["ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(e.code)) { e.preventDefault(); held[e.code] = true; applyKeys(); }
  else if (e.code === "Space" || e.code === "KeyP") { e.preventDefault(); paused || ended ? start() : pause(); }
});
addEventListener("keyup", (e) => { held[e.code] = false; applyKeys(); });

// Touch: hold a finger on your half of the court; the paddle follows it.
const targets: Partial<Record<Side, number>> = {};
function courtY(clientY: number) { const r = canvas.getBoundingClientRect(); return ((clientY - r.top) / r.height) * H; }
function courtSide(clientX: number): Side { const r = canvas.getBoundingClientRect(); return clientX - r.left < r.width / 2 ? Side.Left : Side.Right; }
function updateTouches(e: TouchEvent) {
  e.preventDefault();
  delete targets[Side.Left]; delete targets[Side.Right];
  for (const t of Array.from(e.touches)) {
    const side = mode === "computer" ? Side.Left : courtSide(t.clientX);
    targets[side] = courtY(t.clientY);
  }
  if (paused && !ended && e.type === "touchstart") start();
}
for (const ev of ["touchstart", "touchmove", "touchend", "touchcancel"]) canvas.addEventListener(ev, updateTouches as EventListener, { passive: false });
setInterval(() => {
  for (const side of [Side.Left, Side.Right]) {
    const t = targets[side];
    if (t === undefined) continue;
    const p = side === Side.Left ? game.paddleLeft : game.paddleRight;
    const mid = p.y + p.height / 2;
    game.input(side, (Math.abs(t - mid) < p.speed ? null : t < mid ? Direction.UP : Direction.DOWN) as Direction);
  }
}, 1000 / 60);
canvas.addEventListener("touchend", () => { if (!Object.keys(targets).length) applyKeys(); });

playBtn.addEventListener("click", () => (paused || ended ? start() : pause()));
for (const b of modeBtns) b.addEventListener("click", () => setMode(b.dataset.mode as Mode));
document.addEventListener("visibilitychange", () => { if (document.hidden && !paused) pause(); });

// A game invite from the chat: the computer plays the person you invited.
function play(name: string) {
  setMode("computer");
  opponent = name;
  canvas.scrollIntoView({ behavior: "smooth", block: "center" });
  start();
  setStatus(`You vs ${name}, played by the computer. First to 10.`);
}
const chatApi = mountChat(document.getElementById("chat")!, { play });

// For the browser tests.
(window as unknown as { pong: unknown }).pong = { get game() { return game; }, start, pause, setMode, play, chat: chatApi };

setMode(mode);
loop();
