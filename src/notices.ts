/**
 * The messages the app has shown this session, newest first, so one that went by is not lost: the notification centre lists them under "Earlier".
 * A message may carry the actions that fix what it is about ("Choose the soundtrack…"). Nothing here acts by itself, and nothing is kept after the app closes.
 */
export type NoticeAction = { label: string; run: () => void | Promise<void> };
export type Notice = { id: number; at: number; title: string; text: string; tone: "info" | "error"; actions?: NoticeAction[]; read: boolean };

const MAX = 50;
let list: Notice[] = [];
let next = 1;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());

/** Keep a message. The same title and words twice in a row update the time of the first rather than filling the list. */
export function notify(n: { title: string; text: string; tone?: "info" | "error"; actions?: NoticeAction[] }): Notice {
  const top = list[0];
  if (top && top.title === n.title && top.text === n.text) {
    list = [{ ...top, at: Date.now(), read: false, actions: n.actions ?? top.actions }, ...list.slice(1)];
  } else {
    list = [{ id: next++, at: Date.now(), title: n.title, text: n.text, tone: n.tone ?? "info", actions: n.actions, read: false }, ...list].slice(0, MAX);
  }
  tell();
  return list[0];
}

export const notices = (): Notice[] => list;
export const unread = (): number => list.filter((n) => !n.read).length;
export function markAllRead() { if (list.some((n) => !n.read)) { list = list.map((n) => ({ ...n, read: true })); tell(); } }
export function clearNotices() { list = []; tell(); }
export function subscribe(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; }
/** For tests only. */
export function _reset() { list = []; next = 1; subs.clear(); }
