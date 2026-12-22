// Per-repo settings. Everything else in website/ is the shared template from
// docs template (templates/docs-fumadocs in the pipeline repo); keep repo-specific values here.
export const site = {
  name: "Pong online",
  repo: "manuel-software/pong-online",
  branch: "main",
  // label shown as ~/<path> in the header, lowercase like the design system
  path: "pong-online",
  description: "Pong from a realtime multiplayer web app: one engine ran each match on a NestJS server over websockets, and now plays in your browser.",
  // GitHub Pages project path; overridden by DOCS_BASE_PATH (empty for a custom domain)
  basePath: process.env.DOCS_BASE_PATH ?? "",
  // the browser demo lives at <basePath>/demo/ (web/dist copied in by scripts/sync.mjs);
  // or { text, url } when the demo is hosted elsewhere; false for none
  demo: true as boolean | { text: string; url: string },
  portfolio: "https://manuel.software/projects/pong-online",
  // public URL of the site (for absolute link-preview URLs); no trailing slash
  url: process.env.SITE_URL ?? "https://pong-online.manuel.software",
  // 1200×630 link-preview card, rendered by web/scripts/og.mjs into docs/assets/
  ogImage: "assets/og.jpg",
  ogAlt: "Pong online: a pong court with two paddles, a puck and the score",
};
