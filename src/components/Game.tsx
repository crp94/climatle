"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { DICTS, fill, home } from "@/i18n";
import { SUBREGIONS } from "@/i18n/places";
import { COUNTRIES, country, nameOf } from "@/lib/countries";
import { num } from "@/lib/format";
import type { Kind, Round } from "@/lib/game";
import { CLUES, dailyTarget, dayNumber, fromChallengeCode, isOver, isPast, limit, newRound, openClues, play, randomTarget, showsHint } from "@/lib/game";
import { arrow, distanceKm } from "@/lib/geo";
import type { Tally } from "@/lib/stats";
import { addResult } from "@/lib/stats";
import { KEYS, loadChallenge, loadDaily, loadFlag, loadFree, loadTally, write } from "@/lib/storage";
import type { Lang, RecordFile } from "@/lib/types";
import { LANGS } from "@/lib/types";
import Bonus from "./Bonus";
import { Clue } from "./clues";
import { ArchiveBody, Dialog, HelpBody, SettingsBody, StatsBody } from "./Dialogs";
import Ending from "./Ending";
import GuessInput from "./GuessInput";

interface Session {
  kind: Kind;
  day?: number;
  round: Round;
}
interface Saved {
  today: number;
  daily: Record<string, Round>;
  tally: Tally;
  hard: boolean;
  session: Session;
}
type Panel = "help" | "stats" | "settings" | "archive" | null;

/** Everything the page needs from the address bar and this device, read once. */
function start(): Saved {
  const query = new URLSearchParams(window.location.search);
  const today = dayNumber();
  const daily = loadDaily();
  const hard = loadFlag(KEYS.hard, false);
  const base = { today, daily, tally: loadTally(), hard };

  const code = query.get("c");
  const oldLink = query.get("target")?.toUpperCase(); // links shared by the first version
  const target = code ? fromChallengeCode(code) : oldLink && country(oldLink) ? oldLink : undefined;
  if (target) {
    const saved = loadChallenge();
    return { ...base, session: { kind: "challenge", round: saved?.target === target ? saved : newRound(target, hard) } };
  }
  if (query.has("free")) return { ...base, session: { kind: "free", round: loadFree() ?? newRound(randomTarget(), hard) } };

  const asked = Number(query.get("d"));
  const day = Number.isInteger(asked) && isPast(asked, today) ? asked : Math.max(1, today);
  return { ...base, session: dailySession(day, today, daily, hard) };
}

function dailySession(day: number, today: number, daily: Record<string, Round>, hard: boolean): Session {
  const target = dailyTarget(day);
  const saved = daily[day];
  return { kind: "daily", day, round: saved?.target === target ? saved : newRound(target, hard, isPast(day, today)) };
}

const never = () => () => undefined;

/** The server sends the page around the game; the round itself depends on the player's date and device. */
export default function Game({ lang }: { lang: Lang }) {
  const mounted = useSyncExternalStore(never, () => true, () => false);
  return mounted ? <Play lang={lang} /> : <p className="card note">{DICTS[lang].loading}</p>;
}

function Play({ lang }: { lang: Lang }) {
  const d = DICTS[lang];
  const [saved, setSaved] = useState(start);
  const [file, setFile] = useState<RecordFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [compare, setCompare] = useState<string | null>(() => saved.session.round.turns.findLast((t) => t !== null && t !== saved.session.round.target) ?? null);
  const [message, setMessage] = useState("");
  const [fresh, setFresh] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel>(() => (loadFlag(KEYS.seenHelp, false) || saved.tally.played > 0 ? null : "help"));
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme !== "light");
  const { session, daily, today, tally, hard } = saved;
  const { round, kind, day } = session;

  useEffect(() => {
    let live = true;
    // Browsers keep this file for a day. The count in the address makes sure that it holds every country the code knows.
    fetch(`/data/records.v1.json?n=${COUNTRIES.length}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((f: RecordFile) => live && setFile(f))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [attempt]);

  // A tab left open overnight moves on to the new puzzle, unless a round is under way.
  const latest = useRef(saved);
  useEffect(() => {
    latest.current = saved;
  }, [saved]);
  useEffect(() => {
    const onShow = () => {
      const now = dayNumber();
      const s = latest.current;
      if (document.hidden || now === s.today) return;
      const wasToday = s.session.kind === "daily" && s.session.day === s.today;
      const busy = s.session.round.turns.length > 0 && !isOver(s.session.round);
      setSaved({ ...s, today: now, session: wasToday && !busy ? dailySession(now, now, s.daily, s.hard) : s.session });
      if (wasToday && !busy) {
        setCompare(null);
        setMessage("");
        setFresh(null);
      }
    };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    const timer = setInterval(onShow, 15_000);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
      clearInterval(timer);
    };
  }, []);

  const store = useCallback(
    (next: Round, extra: Partial<Saved> = {}) => {
      setSaved((s) => ({ ...s, ...extra, session: { ...s.session, round: next }, daily: kind === "daily" ? { ...s.daily, [day!]: next } : s.daily }));
      // Another tab may have finished a different day since this one opened.
      if (kind === "daily") write(KEYS.daily, { ...loadDaily(), [day!]: next });
      else write(kind === "free" ? KEYS.free : KEYS.challenge, next);
    },
    [kind, day],
  );

  const target = country(round.target)!;
  const over = isOver(round);

  const opened = openClues(round);

  const turn = (guess: string | null) => {
    const next = play(round, guess);
    if (next === round) return;
    const ends = isOver(next);
    const extra: Partial<Saved> = {};
    if (ends && kind === "free") {
      extra.tally = addResult(loadTally(), guess === next.target);
      write(KEYS.freeStats, extra.tally);
    }
    store(next, extra);
    setFresh(next.turns.length);
    if (guess && guess !== next.target) setCompare(guess);
    const left = limit(next) - next.turns.length;
    const lead = guess ? fill(d.turn.compare, { c: nameOf(country(guess)!, lang) }) : openClues(next) > opened ? d.turn.skipped : "";
    setMessage(ends ? "" : `${lead} ${left === 1 ? d.turn.left1 : fill(d.turn.left, { n: left })}`.trim());
  };

  // Bring the clue that just opened into view.
  useEffect(() => {
    if (fresh === null || over) return;
    document.getElementById(`clue-${opened}`)?.scrollIntoView({ block: "center" });
  }, [fresh, opened, over]);

  const again = () => {
    // After a friend's challenge, go back to an unlimited round that is still open.
    const waiting = kind === "challenge" ? loadFree() : undefined;
    const next = waiting && !isOver(waiting) ? waiting : newRound(randomTarget(round.target), hard);
    write(KEYS.free, next);
    window.history.replaceState(null, "", `${home(lang)}?free`);
    setSaved((s) => ({ ...s, session: { kind: "free", round: next } }));
    setCompare(null);
    setMessage("");
    setFresh(null);
    window.scrollTo(0, 0);
  };

  const setHard = (value: boolean) => {
    write(KEYS.hard, value);
    setSaved((s) => ({ ...s, hard: value, session: s.session.round.turns.length ? s.session : { ...s.session, round: { ...s.session.round, hard: value } } }));
  };
  const setTheme = (value: boolean) => {
    write(KEYS.dark, value);
    document.documentElement.dataset.theme = value ? "dark" : "light";
    setDark(value);
  };
  const closeHelp = () => {
    write(KEYS.seenHelp, true);
    setPanel(null);
  };

  const heading = kind === "daily" ? `${day === today ? d.mode.daily : d.mode.archive} #${day}` : d.mode[kind];
  const record = file?.records[round.target];
  const other = compare && compare !== round.target ? country(compare) : undefined;
  const onDaily = kind === "daily" && day === today;

  return (
    <>
      <nav className="tabs" aria-label="Climatle">
        <a href={home(lang)} aria-current={onDaily ? "page" : undefined}>
          {d.nav.daily}
        </a>
        <a href={`${home(lang)}?free`} aria-current={kind === "free" ? "page" : undefined}>
          {d.nav.free}
        </a>
        {today > 1 && (
          <button type="button" onClick={() => setPanel("archive")}>
            {d.nav.archive}
          </button>
        )}
        <span className="spacer" />
        <button type="button" onClick={() => setPanel("help")}>
          {d.nav.help}
        </button>
        <button type="button" onClick={() => setPanel("stats")}>
          {d.nav.stats}
        </button>
        <button type="button" onClick={() => setPanel("settings")}>
          {d.nav.settings}
        </button>
      </nav>

      <h2 className="round">
        {heading}
        {round.hard && <span className="badge">{d.settings.hard}</span>}
      </h2>

      {failed && (
        <div className="card" role="alert">
          <p>{d.loadError}</p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((a) => a + 1);
            }}
          >
            {d.retry}
          </button>
        </div>
      )}
      {!record && !failed && <p className="card note">{d.loading}</p>}

      {record && file && (
        <>
          {over && (
            <>
              <Ending key={round.target} d={d} lang={lang} kind={kind} day={day} round={round} country={target} record={record} records={file.records} fresh={fresh !== null} onAgain={again} />
              <Bonus key={`b-${round.target}`} d={d} lang={lang} country={target} record={record} answer={round.bonus} onAnswer={(bonus) => store({ ...round, bonus })} />
            </>
          )}
          {over && round.turns.length > 0 && <Turns {...{ d, lang, round, compare, setCompare }} />}
          {Array.from({ length: opened }, (_, i) => (
            <Clue key={i} index={i} isNew={fresh !== null && !over && i === opened - 1} d={d} lang={lang} record={record} name={over ? nameOf(target, lang) : d.mystery} other={other && { name: nameOf(other, lang), record: file.records[other.id] }} />
          ))}
          {!over && opened < CLUES && <p className="locked">{CLUES - opened === 1 ? d.clue.more1 : fill(d.clue.more, { n: CLUES - opened })}</p>}
          {!over && (
            <div className="dock">
              {showsHint(round) && (
                <p className="hint">{fill(d.turn.hint, { s: SUBREGIONS[target.sub][LANGS.indexOf(lang)], l: nameOf(target, lang)[0] })}</p>
              )}
              <Turns {...{ d, lang, round, compare, setCompare }} />
              <p role="status" className="status">
                {message}
              </p>
              <GuessInput d={d} lang={lang} used={round.turns} last={round.turns.length === limit(round) - 1} onGuess={turn} onSkip={() => turn(null)} onMessage={setMessage} />
            </div>
          )}
        </>
      )}

      {panel === "help" && (
        <Dialog title={d.help.h} close={d.nav.close} onClose={closeHelp}>
          <HelpBody d={d} />
        </Dialog>
      )}
      {panel === "stats" && (
        <Dialog title={d.nav.stats} close={d.nav.close} onClose={() => setPanel(null)}>
          <StatsBody d={d} daily={daily} today={today} free={tally} />
        </Dialog>
      )}
      {panel === "archive" && (
        <Dialog title={d.archive.h} close={d.nav.close} onClose={() => setPanel(null)}>
          <ArchiveBody d={d} lang={lang} daily={daily} today={today} />
        </Dialog>
      )}
      {panel === "settings" && (
        <Dialog title={d.nav.settings} close={d.nav.close} onClose={() => setPanel(null)}>
          <SettingsBody d={d} dark={dark} hard={hard} locked={round.turns.length > 0 && round.hard !== hard} onDark={setTheme} onHard={setHard} />
        </Dialog>
      )}
    </>
  );
}

function Turns({ d, lang, round, compare, setCompare }: { d: Dict; lang: Lang; round: Round; compare: string | null; setCompare: (id: string | null) => void }) {
  if (!round.turns.length) return null;
  const target = country(round.target)!;
  return (
    <ul className="turns" aria-label={d.turn.guesses} title={d.turn.pick}>
      {round.turns.map((id, i) => {
        if (id === null) return <li key={i}>{d.turn.skippedChip}</li>;
        const c = country(id)!;
        if (id === round.target) return <li key={i} className="right">✓ {nameOf(c, lang)}</li>;
        return (
          <li key={i}>
            <button type="button" aria-pressed={compare === id} onClick={() => setCompare(compare === id ? null : id)}>
              {nameOf(c, lang)}{" "}
              {!round.hard && (
                <span className="where">
                  {num(distanceKm(c.ll, target.ll), lang)} km {arrow(c.ll, target.ll)}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
