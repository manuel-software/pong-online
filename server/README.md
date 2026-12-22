# server

The NestJS module that ran Pong for the team app, kept as reference. It does not build on its own: it imports the app's user and auth modules (`src/users/...`, `src/auth/...`), which are not in this repo.

- `pong-queue.gateway.ts`: socket.io namespace `/pong-queue`, the matchmaking queue
- `pong-game.gateway.ts`: namespace `/pong-game`, key events in, game state out
- `pong-game.service.ts`: one `Pong` engine per match, ticked 32 times a second, state broadcast to each match's room, scores saved
- `pong-game.controller.ts`: REST routes for games, practice matches and rankings
- `entities/`, `dto/`: the TypeORM entity and request shapes

The engine itself is [../engine](../engine). The docs page is https://pong-online.manuel.software/multiplayer/.
