"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import type { Dict } from "@/i18n";
import { home } from "@/i18n";
import type { Round } from "@/lib/game";
import { dayDate, isOver, isWon } from "@/lib/game";
import type { Tally } from "@/lib/stats";
import { dailyStats } from "@/lib/stats";
import type { Lang } from "@/lib/types";

/** Native dialog: it traps focus, closes with Escape and gives focus back. */
export function Dialog({ title, close, onClose, children }: { title: string; close: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label={close} onClick={() => ref.current?.close()}>
            ✕
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function Figures({ d, t }: { d: Dict; t: Tally }) {
  const rate = t.played ? Math.round((t.won / t.played) * 100) : 0;
  return (
    <dl className="figures">
      {[
        [t.played, d.stats.played],
        [`${rate}%`, d.stats.won],
        [t.currentStreak, d.stats.streak],
        [t.maxStreak, d.stats.best],
      ].map(([v, label]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StatsBody({ d, daily, today, free }: { d: Dict; daily: Record<string, Round>; today: number; free: Tally }) {
  const s = dailyStats(daily, today);
  const max = Math.max(1, ...s.spread);
  return (
    <>
      <h3>{d.stats.daily}</h3>
      <Figures d={d} t={s} />
      {s.won > 0 && (
        <>
          <h4>{d.stats.spread}</h4>
          <ol className="histogram">
            {s.spread.map((n, i) => (
              <li key={i}>
                <span>{i + 1}</span>
                <span className="fill" style={{ width: `${(n / max) * 80}%` }} />
                <span>{n}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="note">{d.stats.archive}</p>
      <h3>{d.stats.free}</h3>
      <Figures d={d} t={free} />
    </>
  );
}

export function ArchiveBody({ d, lang, daily, today }: { d: Dict; lang: Lang; daily: Record<string, Round>; today: number }) {
  const days = Array.from({ length: Math.max(0, today - 1) }, (_, i) => today - 1 - i);
  const format = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <>
      <p>{d.archive.p}</p>
      <ul className="days">
        {days.map((day) => {
          const r = daily[day];
          const state = !r?.turns.length ? "" : !isOver(r) ? d.archive.open : isWon(r) ? d.archive.solved : d.archive.lost;
          return (
            <li key={day}>
              <a href={`${home(lang)}?d=${day}`}>
                <b>#{day}</b> <span>{format.format(dayDate(day))}</span> <span className="note">{state}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function SettingsBody({ d, dark, hard, locked, onDark, onHard }: { d: Dict; dark: boolean; hard: boolean; locked: boolean; onDark: (v: boolean) => void; onHard: (v: boolean) => void }) {
  return (
    <>
      <label className="toggle">
        <span>{d.settings.dark}</span>
        <input type="checkbox" role="switch" checked={dark} onChange={(e) => onDark(e.target.checked)} />
      </label>
      <label className="toggle">
        <span>
          {d.settings.hard}
          <small>
            {d.settings.hardSub} {locked && d.settings.hardLocked}
          </small>
        </span>
        <input type="checkbox" role="switch" checked={hard} onChange={(e) => onHard(e.target.checked)} />
      </label>
    </>
  );
}

export function HelpBody({ d }: { d: Dict }) {
  return (
    <>
      <ol className="steps">
        {d.help.items.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <button type="button" className="primary" onClick={(e) => e.currentTarget.closest("dialog")?.close()}>
        {d.help.start}
      </button>
    </>
  );
}
