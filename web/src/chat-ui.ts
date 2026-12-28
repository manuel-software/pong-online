// The chat panel of the demo. The rules come from ../../chat (the team app's
// chat, in memory); the other people in the room are a short script in
// crowd.ts, so nothing here talks to a server.
import { Chat, LOUNGE, MessageType, Privilege, type Message } from "../../chat/chat";
import { ME, BOTS, Crowd } from "./crowd";

export interface ChatHooks {
  /** A game invite with you in it was accepted: start a match against them. */
  play(opponent: string): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

// Same idea as the original: each name keeps one colour, one of the six
// categorical colours of the design tokens (--palette-1..6 in demo.css).
const COLORS = [1, 2, 3, 4, 5, 6].map((n) => `var(--palette-${n})`);
const colorOf = (name: string) => COLORS[[...name].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % COLORS.length];

export function mountChat(root: HTMLElement, hooks: ChatHooks) {
  const chat = new Chat([ME, ...BOTS]);
  const tabs = root.querySelector<HTMLElement>(".tabs")!;
  const log = root.querySelector<HTMLOListElement>(".log")!;
  const form = root.querySelector<HTMLFormElement>("form")!;
  const input = form.querySelector<HTMLInputElement>("input")!;
  let active = LOUNGE;
  const unread = new Set<string>();

  const roomLabel = (name: string) => {
    const room = chat.rooms.get(name)!;
    return room.direct ? [...room.members].find((m) => m !== ME) ?? name : `#${name}`;
  };

  function renderTabs() {
    tabs.replaceChildren(...chat.roomsOf(ME).map((r) => {
      const b = el("button", "tab", roomLabel(r.name));
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(r.name === active));
      if (unread.has(r.name)) b.classList.add("unread");
      b.addEventListener("click", () => { active = r.name; unread.delete(r.name); renderTabs(); renderLog(); input.focus(); });
      return b;
    }));
  }

  function line(m: Message) {
    const li = el("li", `msg ${m.type}`);
    if (chat.showTime.get(ME) ?? true) {
      const d = new Date(m.at);
      li.append(el("time", "at", `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`));
    }
    if (m.type === MessageType.Message) {
      const prefix = m.privilege === Privilege.Owner ? "@" : m.privilege === Privilege.Admin ? "+" : "";
      const who = el("span", "who", `<${prefix}${m.name}>`);
      who.style.color = colorOf(m.name!);
      li.append(who, " ", el("span", "text", m.text));
    } else if (m.type === MessageType.Game) {
      li.append(el("span", "text", `${m.name} ${m.text}`));
      const [from, to] = m.players!;
      if (to === ME || from === ME) {
        const opponent = from === ME ? to : from;
        const b = el("button", "play", "Play");
        b.addEventListener("click", () => hooks.play(opponent));
        li.append(" ", b);
      }
    } else {
      const star = m.name ? `* ${m.name} ` : m.type === MessageType.Command || m.type === MessageType.Welcome ? "" : "* ";
      li.append(el("span", "text", `${star}${m.text}`));
    }
    return li;
  }

  function renderLog() {
    log.replaceChildren(...chat.visible(ME, active).map(line));
    log.scrollTop = log.scrollHeight;
  }

  chat.onMessage((m) => {
    if (m.to && m.to !== ME) return;
    const mine = chat.rooms.get(m.room)?.members.has(ME);
    if (!mine) return;
    // A new direct message opens its tab; a message elsewhere marks it unread.
    if (m.room !== active) unread.add(m.room);
    queueMicrotask(() => { renderTabs(); if (m.room === active) renderLog(); });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value;
    input.value = "";
    const before = new Set(chat.roomsOf(ME).map((r) => r.name));
    chat.send(ME, active, text);
    // /msg and /join switch to the room they opened.
    const opened = chat.roomsOf(ME).find((r) => !before.has(r.name));
    if (opened) { active = opened.name; unread.delete(opened.name); }
    if (/^\/msg\s+(\S+)/i.test(text.trim())) {
      const dm = chat.roomsOf(ME).find((r) => r.direct && r.members.has(text.trim().split(/\s+/)[1]));
      if (dm) { active = dm.name; unread.delete(dm.name); }
    }
    renderTabs(); renderLog();
  });

  const crowd = new Crowd(chat, hooks);
  renderTabs(); renderLog();
  crowd.start();
  return { chat, crowd, get active() { return active; } };
}
