// Build the browser demo into one self-contained dist/index.html: the team's
// pong engine (../engine) plus a small canvas front end (src/main.ts).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";

// Version stamp: shown in the page and written to dist/version.json, so a
// test can check that the live site serves the commit that was deployed.
const git = (...a) => { try { return execFileSync("git", a, { encoding: "utf8" }).trim(); } catch { return ""; } };
const sha = process.env.GITHUB_SHA || git("rev-parse", "HEAD") || "unknown";
const version = git("describe", "--tags", "--always", "--dirty") || sha.slice(0, 7);
const stamp = { version, sha, built: new Date().toISOString() };
// Public URL for absolute link-preview URLs (og:image must be absolute).
const siteUrl = (process.env.SITE_URL ?? "https://pong-online.manuel.software").replace(/\/$/, "");

execFileSync("npx", ["tsc", "--noEmit"], { stdio: "inherit" });
mkdirSync("dist", { recursive: true });
const out = await build({ entryPoints: ["src/main.ts"], bundle: true, format: "iife", minify: true, write: false, target: "es2020" });
const js = out.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const html = readFileSync("index.template.html", "utf8")
  .replace("<!--APP-->", () => `<script>${js}</script>`)
  .replaceAll("__VERSION__", version)
  .replaceAll("__SITE_URL__", siteUrl);
writeFileSync("dist/index.html", html);
if (existsSync("../docs/assets/og-demo.jpg")) copyFileSync("../docs/assets/og-demo.jpg", "dist/og.jpg");
writeFileSync("dist/version.json", JSON.stringify(stamp, null, 2) + "\n");
console.log("dist/index.html", version, html.length, "bytes");
