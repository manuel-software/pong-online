// The chat rules from the team app, in memory. The server version
// (chat-room.service.ts in the private app) kept rooms, privileges and flags
// in Postgres and pushed each message over a socket; this one keeps them in a
// few maps so the browser demo can run the same commands with no server.
// The command names, privileges and replies follow the server.

export enum MessageType {
  Message = "message",
  Welcome = "welcome",
  Info = "info",
  Joined = "joined",
  Left = "left",
  Kicked = "kicked",
  Muted = "muted",
  Banned = "banned",
  Command = "command",
  Game = "game",
}

export enum Privilege { User, Admin, Owner }

export interface Message {
  type: MessageType;
  room: string;
  text: string;
  at: number;
  name?: string;
  privilege?: Privilege;
  /** Only this user sees it (command replies). */
  to?: string;
  /** Game invites: the two players. */
  players?: [string, string];
}

export interface Room {
  name: string;
  direct: boolean;
  owner?: string;
  admins: string[];
  members: Set<string>;
  /** user -> time (ms) the mute or ban ends */
  muted: Map<string, number>;
  banned: Map<string, number>;
  messages: Message[];
}

export const LOUNGE = "lounge";

const HELP = [
  "-- -- User commands:",
  "-- /help - Shows this list",
  "-- /create 'roomname' - Creates a new channel.",
  "-- /join 'roomname' - Joins a channel.",
  "-- /leave - Leaves a channel.",
  "-- /block 'username' - Stops receiving messages from a user and hides all their messages.",
  "-- /unblock 'username' - Unblocks a user and shows all their messages again.",
  "-- /blocklist - Shows a list of blocked users.",
  "-- /msg 'username' 'text' - Starts a conversation with the user.",
  "-- /showtime - Turns on/off the time on the messages.",
  "-- -- Room commands:",
  "-- /invite 'username' - Sends an invitation to a game.",
  "-- /admin 'username' - Gives administrator to user.",
  "-- /remove 'username' - Removes administrator status.",
  "-- /ownerlist, /adminlist - Shows the owner or the admins.",
  "-- /kick 'username' - Kicks user.",
  "-- /mute 'username' 'seconds' - Mutes user for x seconds.",
  "-- /unmute 'username' - Unmutes user.",
  "-- /ban 'username' 'seconds' - Bans user for x seconds.",
  "-- /unban 'username' - Unbans user.",
];

/** Direct-message rooms are named after both users, sorted, so each pair has one. */
export const directRoomName = (a: string, b: string) => [a, b].sort().join("+");

export class Chat {
  rooms = new Map<string, Room>();
  blocked = new Map<string, Set<string>>();
  showTime = new Map<string, boolean>();
  private listeners: ((m: Message) => void)[] = [];

  constructor(public users: string[], public now: () => number = Date.now) {
    this.createRoom(LOUNGE);
    for (const u of users) this.blocked.set(u, new Set());
  }

  onMessage(fn: (m: Message) => void) { this.listeners.push(fn); }

  /** Rooms a user is in, lounge first, direct messages last. */
  roomsOf(user: string): Room[] {
    return [...this.rooms.values()].filter((r) => r.members.has(user)).sort((a, b) => Number(a.direct) - Number(b.direct));
  }

  /** What a user sees in a room: their own command replies, and nothing from users they blocked. */
  visible(user: string, room: string): Message[] {
    const r = this.rooms.get(room);
    if (!r) return [];
    const blocked = this.blocked.get(user) ?? new Set();
    return r.messages.filter((m) => (!m.to || m.to === user) && !(m.type === MessageType.Message && m.name && blocked.has(m.name)));
  }

  privilege(room: Room, user: string): Privilege {
    return room.owner === user ? Privilege.Owner : room.admins.includes(user) ? Privilege.Admin : Privilege.User;
  }

  createRoom(name: string, owner?: string, direct = false): Room {
    const room: Room = { name, direct, owner, admins: [], members: new Set(), muted: new Map(), banned: new Map(), messages: [] };
    this.rooms.set(name, room);
    return room;
  }

  join(user: string, name: string) {
    const room = this.rooms.get(name)!;
    if (room.members.has(user)) return;
    room.members.add(user);
    if (!room.direct) {
      this.push({ type: MessageType.Welcome, room: name, text: `welcome to #${name}`, to: user });
      this.push({ type: MessageType.Joined, room: name, name: user, text: `has joined #${name}` });
    }
  }

  leave(user: string, name: string, type = MessageType.Left, text = `has left #${name}`) {
    const room = this.rooms.get(name)!;
    this.push({ type, room: name, name: user, text });
    room.members.delete(user);
    room.admins = room.admins.filter((a) => a !== user);
  }

  /** A line typed by a user: a command if it starts with '/', otherwise a message. */
  send(user: string, roomName: string, text: string) {
    const room = this.rooms.get(roomName);
    if (!room || !room.members.has(user)) return;
    const line = text.trim();
    if (!line) return;
    if (line[0] === "/") return this.command(user, room, line.split(/\s+/));
    const mutedUntil = room.muted.get(user);
    if (mutedUntil && mutedUntil > this.now()) return this.reply(user, room, `you are muted in #${room.name}`);
    if (room.direct) {
      const other = [...room.members].find((m) => m !== user);
      if (other && this.blocked.get(other)?.has(user)) return this.reply(user, room, `${other} isn't receiving your messages`);
    }
    this.push({ type: MessageType.Message, room: room.name, name: user, text: line, privilege: this.privilege(room, user) });
  }

  private push(m: Omit<Message, "at">) {
    const msg = { ...m, at: this.now() } as Message;
    this.rooms.get(msg.room)!.messages.push(msg);
    for (const fn of this.listeners) fn(msg);
    return msg;
  }

  private reply(user: string, room: Room, text: string) {
    this.push({ type: MessageType.Command, room: room.name, text, to: user });
  }

  private exists(user: string, room: Room, name: string | undefined) {
    if (name && this.users.includes(name)) return true;
    this.reply(user, room, `there is no user named ${name ?? ""}`);
    return false;
  }

  private isStaff(room: Room, user: string) { return this.privilege(room, user) !== Privilege.User; }

  private command(user: string, room: Room, args: string[]) {
    const [cmd, a, b] = [args[0].toLowerCase(), args[1], args[2]];
    const usage = (n: number) => {
      if (args.length - 1 >= n) return false;
      this.reply(user, room, `${cmd} format is incorrect - type '/help' for more info`);
      return true;
    };
    const roomOnly = () => {
      if (!room.direct) return false;
      this.reply(user, room, `you can only use User commands here - type '/help' for more info`);
      return true;
    };
    const staffOnly = (what: string) => {
      if (this.isStaff(room, user)) return false;
      this.reply(user, room, `you need to be the owner or an admin to ${what}`);
      return true;
    };
    const blocked = this.blocked.get(user)!;
    switch (cmd) {
      case "/help":
        for (const line of HELP) this.reply(user, room, line);
        return;
      case "/showtime":
        this.showTime.set(user, !(this.showTime.get(user) ?? true));
        return this.reply(user, room, `time is now ${this.showTime.get(user) ? "on" : "off"}`);
      case "/create": {
        if (usage(1)) return;
        const name = a.replace(/^#/, "").toLowerCase();
        if (this.rooms.has(name)) return this.reply(user, room, `${name} room already exists`);
        this.createRoom(name, user);
        return this.join(user, name);
      }
      case "/join": {
        if (usage(1)) return;
        const name = a.replace(/^#/, "").toLowerCase();
        const target = this.rooms.get(name);
        if (!target || target.direct) return this.reply(user, room, `#${name} room doesn't exist`);
        if (target.members.has(user)) return this.reply(user, room, `you're already in #${name}`);
        const bannedUntil = target.banned.get(user);
        if (bannedUntil && bannedUntil > this.now()) return this.reply(user, room, `you are banned from #${name}`);
        return this.join(user, name);
      }
      case "/leave":
        if (room.name === LOUNGE) return this.reply(user, room, `you cannot leave #${LOUNGE}`);
        return this.leave(user, room.name);
      case "/block":
        if (usage(1) || !this.exists(user, room, a)) return;
        if (a === user) return this.reply(user, room, `you can't block yourself`);
        if (blocked.has(a)) return this.reply(user, room, `user ${a} is already blocked`);
        blocked.add(a);
        return this.reply(user, room, `user ${a} is now blocked and you won't be able to see their messages`);
      case "/unblock":
        if (usage(1) || !this.exists(user, room, a)) return;
        if (!blocked.delete(a)) return this.reply(user, room, `user ${a} is not blocked`);
        return this.reply(user, room, `user ${a} is now unblocked and you will be able to see their messages again`);
      case "/blocklist":
        return this.reply(user, room, blocked.size ? `the users blocked are ${[...blocked].join(", ")}` : `you have no users blocked`);
      case "/msg": {
        if (usage(1) || !this.exists(user, room, a)) return;
        if (a === user) return this.reply(user, room, `you can't start a conversation with yourself`);
        if (blocked.has(a)) return this.reply(user, room, `you can't start a conversation with someone you've blocked`);
        const name = directRoomName(user, a);
        const dm = this.rooms.get(name) ?? this.createRoom(name, undefined, true);
        dm.members.add(user); dm.members.add(a);
        const text = args.slice(2).join(" ");
        if (text) this.send(user, name, text);
        return;
      }
      case "/invite":
        if (roomOnly() || usage(1) || !this.exists(user, room, a)) return;
        if (a === user) return this.reply(user, room, `you can't game with yourself`);
        if (blocked.has(a)) return this.reply(user, room, `you can't start a game with someone you've blocked`);
        this.push({ type: MessageType.Game, room: room.name, name: user, text: `invited ${a} to a game of pong`, players: [user, a] });
        return;
      case "/ownerlist":
        if (roomOnly()) return;
        return this.reply(user, room, room.owner ? `the owner of this room is ${room.owner}` : `this room has no owner`);
      case "/adminlist":
        if (roomOnly()) return;
        return this.reply(user, room, room.admins.length ? `the admins of this room are ${room.admins.join(", ")}` : `this room has no admins`);
      case "/admin":
        if (roomOnly() || usage(1) || staffOnly("give admin to another user") || !this.exists(user, room, a)) return;
        if (a === user) return this.reply(user, room, `you can't give yourself admin status`);
        if (this.isStaff(room, a)) return this.reply(user, room, `that user is already the owner or an admin`);
        room.admins.push(a);
        this.push({ type: MessageType.Info, room: room.name, text: `the user ${a} has been added as an admin` });
        return;
      case "/remove":
        if (roomOnly() || usage(1) || staffOnly("remove admin from another user") || !this.exists(user, room, a)) return;
        if (a === room.owner) return this.reply(user, room, `you can't remove the owner`);
        if (!room.admins.includes(a)) return this.reply(user, room, `there is no user named ${a} in the admin list`);
        room.admins = room.admins.filter((x) => x !== a);
        this.push({ type: MessageType.Info, room: room.name, text: `the user ${a} has been removed as an admin` });
        return;
      case "/kick":
        if (roomOnly() || usage(1) || staffOnly("kick another user") || !this.exists(user, room, a)) return;
        if (a === user) return this.reply(user, room, `you can't kick yourself out of the room`);
        if (a === room.owner) return this.reply(user, room, `you can't kick the owner of the room`);
        if (!room.members.has(a)) return this.reply(user, room, `${a} isn't in #${room.name}`);
        return this.leave(a, room.name, MessageType.Kicked, `has been kicked by ${user}`);
      case "/mute":
      case "/ban": {
        const what = cmd === "/mute" ? "mute" : "ban";
        if (roomOnly() || usage(2) || staffOnly(`${what} another user`) || !this.exists(user, room, a)) return;
        if (a === user) return this.reply(user, room, `you can't ${what} yourself`);
        if (a === room.owner) return this.reply(user, room, `you can't ${what} the owner of the room`);
        const seconds = Number(b);
        if (!Number.isInteger(seconds) || seconds <= 0) return this.reply(user, room, `time should be a number of seconds`);
        (what === "mute" ? room.muted : room.banned).set(a, this.now() + seconds * 1000);
        if (what === "mute") {
          this.push({ type: MessageType.Muted, room: room.name, name: a, text: `has been muted for ${seconds} seconds by ${user}` });
        } else if (room.members.has(a)) {
          this.leave(a, room.name, MessageType.Banned, `has been banned for ${seconds} seconds by ${user}`);
        }
        return;
      }
      case "/unmute":
      case "/unban": {
        const list = cmd === "/unmute" ? room.muted : room.banned;
        if (roomOnly() || usage(1) || staffOnly(`${cmd.slice(1)} another user`) || !this.exists(user, room, a)) return;
        if (!list.delete(a)) return this.reply(user, room, `${a} is not ${cmd === "/unmute" ? "muted" : "banned"}`);
        this.push({ type: MessageType.Info, room: room.name, text: `${a} has been ${cmd.slice(1)}${cmd === "/unban" ? "ned" : "d"} by ${user}` });
        return;
      }
      default:
        return this.reply(user, room, `${cmd} command doesn't exist`);
    }
  }
}
