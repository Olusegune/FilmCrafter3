import { t } from "./i18n";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import * as I from "./icons";
import { markAllRead, notices, subscribe, unread, type NoticeAction } from "./notices";

/** Something in the film that is waiting for the person, worked out from what the screen already knows. It costs nothing and does nothing by itself; its button only takes you there. */
export type Need = { id: string; title: string; text: string; tone?: "error" | "info"; action?: NoticeAction };

const ago = (at: number, now: number) => {
  const s = Math.max(0, Math.round((now - at) / 1000));
  return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
};

/**
 * The bell on the rail and the list it opens: first what needs you now (failed shots, takes Review wants you to look at, keyframes that failed their check), then the messages shown
 * earlier this session, newest first. Each line has the button that takes you to the fix. Opening the list marks the messages as seen; what needs you stays until it is dealt with.
 */
export function NoticeCentre({ needs = [] }: { needs?: Need[] }) {
  const all = useSyncExternalStore(subscribe, notices);
  const fresh = useSyncExternalStore(subscribe, unread);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const count = needs.length + fresh;

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setOpen(false); bell.current?.focus(); } };
    const click = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node) && !bell.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("mousedown", click); };
  }, [open]);
  useEffect(() => { if (open) markAllRead(); }, [open, all]);

  const act = (a: NoticeAction) => { setOpen(false); void a.run(); };
  const now = Date.now();
  return (
    <>
      <button ref={bell} data-k="notices" className={open ? "active" : ""} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}
              title={count ? t("{count} thing{n} for you", { count: count, n: count === 1 ? "" : "s" }) : t("Nothing needs you")}>
        <I.Bell /><span>{t("Notices")}</span>{count ? <i className="rail-badge" aria-label={t("{count} need attention", { count: count })}>{count > 99 ? "99+" : count}</i> : null}
      </button>
      {open && createPortal(                                               /* outside the rail, so the rail's own button style does not reach the list */
        <div ref={box} className="notice-centre glass" role="dialog" aria-label={t("Notices")}>
          <header><h3>{t("Notices")}</h3><button className="btn ghost small" onClick={() => setOpen(false)} aria-label={t("Close notices")}>✕</button></header>
          <section aria-label={t("Needs you")}>
            <p className="nc-head">{t("Needs you")}{needs.length ? ` · ${needs.length}` : ""}</p>
            {needs.length === 0 ? <p className="dim nc-empty">{t("Nothing is waiting for you.")}</p> : (
              <ul>{needs.map((n) => (
                <li key={n.id} className={n.tone === "error" ? "bad" : ""}>
                  <div className="nc-t">{n.title}</div><div className="nc-s">{n.text}</div>
                  {n.action && <button className="btn small" onClick={() => act(n.action!)}>{n.action.label}</button>}
                </li>))}
              </ul>)}
          </section>
          <section aria-label={t("Earlier")}>
            <p className="nc-head">{t("Earlier")}{all.length ? ` · ${all.length}` : ""}</p>
            {all.length === 0 ? <p className="dim nc-empty">{t("Messages you have seen this session are kept here.")}</p> : (
              <ul>{all.map((n) => (
                <li key={n.id} className={n.tone === "error" ? "bad" : ""}>
                  <div className="nc-t">{n.title} <span className="nc-when">{ago(n.at, now)}</span></div><div className="nc-s">{n.text}</div>
                  {n.actions?.length ? <div className="nc-acts">{n.actions.map((a) => <button key={a.label} className="btn small" onClick={() => act(a)}>{a.label}</button>)}</div> : null}
                </li>))}
              </ul>)}
          </section>
        </div>, document.body)}
    </>
  );
}
