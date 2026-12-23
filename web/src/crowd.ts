// The made-up people in the demo's chat. They are a short script, not other
// players: a few lines on a timer, and answers to what you type.
import { Chat, LOUNGE, MessageType, type Message } from "../../chat/chat";

export const ME = "guest";
export const BOTS = ["ana", "kai", "noor", "sam"];

const OPENING: [number, string, string][] = [
  [700, "kai", "anyone up for a game?"],
  [2000, "noor", "kai you lost 10 to 3 last time"],
  [3400, "ana", "welcome! type /help to see the commands"],
  [5000, "sam", "/invite kai"],
  [6800, "kai", "gg sam, that puck speeds up fast"],
  [8600, "noor", "/msg guest psst, send kai an /invite"],
];

const SMALL_TALK = [
  "ha, same",
  "the puck gets faster every hit, watch out",
  "first to 10, no rematches",
  "try /msg kai, they always say yes",
  "who's the owner here? oh right, ana",
];

export class Crowd {
  private timers: number[] = [];
  private talk = 0;

  constructor(private chat: Chat, private hooks: { play(opponent: string): void }) {
    // ana made the lounge, so she owns it; sam helps out as an admin.
    const lounge = chat.rooms.get(LOUNGE)!;
    lounge.owner = "ana";
    for (const b of BOTS) lounge.members.add(b);
    lounge.admins.push("sam");
    chat.onMessage((m) => this.react(m));
  }

  start() {
    this.chat.join(ME, LOUNGE);
    for (const [t, who, text] of OPENING) this.later(t, () => this.say(who, LOUNGE, text));
  }

  stop() { for (const t of this.timers) clearTimeout(t); this.timers = []; }

  /** After a match, the opponent posts the result in the lounge. */
  result(opponent: string, mine: number, theirs: number) {
    this.later(600, () => this.say(opponent, LOUNGE, mine > theirs ? `gg, ${mine} to ${theirs} for you` : `gg! ${theirs} to ${mine}, rematch?`));
  }

  private later(ms: number, fn: () => void) { this.timers.push(window.setTimeout(fn, ms)); }

  private say(who: string, room: string, text: string) {
    if (this.chat.rooms.get(room)?.members.has(who)) this.chat.send(who, room, text);
  }

  private react(m: Message) {
    const room = this.chat.rooms.get(m.room)!;
    if (m.type === MessageType.Game && m.players?.[0] === ME) {
      const bot = m.players[1];
      this.later(700, () => this.say(bot, m.room, "on my way, press Play"));
      return;
    }
    if (m.name !== ME || m.type !== MessageType.Message) return;
    if (room.direct) {
      const bot = [...room.members].find((x) => x !== ME)!;
      this.later(900, () => this.say(bot, room.name, `hey! type /invite ${bot} in #${LOUNGE} and I'll play you`));
      return;
    }
    if (/\badmin\b/i.test(m.text) && room.name === LOUNGE && room.owner === "ana") {
      this.later(900, () => this.say("ana", LOUNGE, `/admin ${ME}`));
      return;
    }
    const bot = BOTS[(this.talk + 1) % BOTS.length];
    const text = SMALL_TALK[this.talk++ % SMALL_TALK.length];
    this.later(1100, () => this.say(bot, room.name, text));
  }
}

