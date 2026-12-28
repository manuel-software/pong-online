# pong-online

Pong from a realtime multiplayer web app, built by a small team as a personal learning project. One game engine ran every match on a NestJS server and streamed the state to both players and any spectators over websockets. This repo keeps the game and the chat rules, and runs both in your browser.

**Play it:** https://pong-online.manuel.software/demo/ · **Docs:** https://pong-online.manuel.software

| Folder | What |
| --- | --- |
| [engine/](engine) | The game engine in TypeScript: court, puck, paddles and the computer player. No dependencies. |
| [chat/](chat) | The chat rules from the app (rooms, owners, admins, mutes, bans, blocking, direct messages, game invites), in memory for the demo. |
| [server/](server) | The NestJS multiplayer module: matchmaking queue, a 32-tick game loop, socket.io rooms. Reference only. |
| [web/](web) | The browser demo (the engine and the chat, with a scripted room of made-up people), and the Playwright tests for the demo and the docs. |
| [docs/](docs), [website/](website) | The docs site, built with Fumadocs. |

## Run

```bash
make web    # web/dist/index.html, open it in a browser
make docs   # the docs site in site/, with the demo at /demo/
make e2e    # Playwright on desktop and phone
```

Node 22. `make e2e` serves `site/` locally and tests it.

## Credits

The original app was a team project: game engine, server, chat and front end were written together by the team, who agreed to publishing this part.

## AI usage

An assistant helped extract the engine and the multiplayer code from the team app, port the chat rules to memory, write the browser front end and its tests, and write the docs.
