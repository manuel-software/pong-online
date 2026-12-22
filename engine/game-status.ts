// The match states the engine reports. The server stores the same values in
// its database (server/entities/pong-game.entity.ts re-exports this enum).
export enum GameStatus {
  STARTING = "starting",
  PLAYING = "playing",
  FINISHED = "finished",
  SUSPENDED = "suspended",
}
