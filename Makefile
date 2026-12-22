# Pong online: the engine, the multiplayer server module and a browser demo.
.PHONY: all web docs docs-serve e2e og clean fclean re

all: docs

# The browser demo: one self-contained web/dist/index.html.
web:
	cd web && npm ci && npm run build

# The docs site (Fumadocs, docs/*.mdx) in site/, with the demo at /demo/.
docs: web
	cd website && npm ci && npm run build
	rm -rf site && cp -r website/out site

docs-serve: web
	cd website && npm ci && npm run dev

# Playwright: the demo on desktop and phone, the docs pages and link previews.
e2e: docs
	cd web && npx playwright test

# Link-preview cards (docs/assets/og.jpg, og-demo.jpg) from web/og.cards.json.
og:
	cd web && npm ci && npm run og

clean:
	rm -rf site .serve web/test-results web/playwright-report web/screenshots web/clips

fclean: clean
	rm -rf web/dist web/node_modules website/out website/.next website/node_modules

re: fclean all
