"use client";

import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { fill, home } from "@/i18n";
import { nameOf } from "@/lib/countries";
import { deg, num, percent } from "@/lib/format";
import type { Kind, Round } from "@/lib/game";
import { challengeCode, isWon } from "@/lib/game";
import { bonusScore } from "@/lib/projections";
import { shareText } from "@/lib/share";
import type { Country, CountryRecord, Lang, RecordFile } from "@/lib/types";
import CountryMap from "./CountryMap";

interface Props {
  d: Dict;
  lang: Lang;
  kind: Kind;
  day?: number;
  round: Round;
  country: Country;
  record: CountryRecord;
  records: RecordFile["records"];
  /** the round ended just now, rather than being reopened */
  fresh: boolean;
  onAgain: () => void;
}

function share(d: Dict, record: CountryRecord, lang: Lang) {
  const ratio = record.cum / record.pop;
  if (ratio > 0.95 && ratio < 1.05) return d.end.shareSame;
  if (ratio >= 1) return fill(d.end.shareMore, { x: num(ratio, lang, 1) });
  return fill(d.end.shareLess, { x: percent(ratio * 100, lang) });
}

function Countdown({ text }: { text: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const minutes = Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 60_000));
  return <p className="note">{fill(text, { t: `${Math.floor(minutes / 60)} h ${minutes % 60} min` })}</p>;
}

export default function Ending({ d, lang, kind, day, round, country, record, records, fresh, onAgain }: Props) {
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const name = nameOf(country, lang);
  const all = Object.values(records);
  const cooler = all.filter((r) => r.warm < record.warm).length;

  useEffect(() => {
    if (!fresh) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [fresh]);

  const onShare = async () => {
    const base = window.location.origin + home(lang);
    // The day is in the link, so a friend who opens it tomorrow still gets the same country.
    const url = `${base}?${kind === "daily" ? `d=${day}` : `c=${challengeCode(country.id)}`}`;
    const text = shareText({ round, day: kind === "daily" ? day : undefined, t: record.t, url, hardLabel: d.settings.hardShort, bonus: round.bonus && bonusScore(country, round.bonus) });
    // Desktop share sheets are poor at plain text, so only touch devices get one.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus(d.end.copied);
    } catch {
      setStatus(d.end.copyFailed);
      setManual(text);
    }
  };

  return (
    <section className="card ending">
      <p className="tag">{isWon(round) ? fill(d.end.won, { n: round.turns.length }) : d.end.lost}</p>
      <h2 ref={heading} tabIndex={-1} className="answer">
        {name}
      </h2>
      <CountryMap country={country} label={fill(d.end.mapLabel, { c: name })} />
      <p>{fill(d.end.warm, { v: deg(record.warm, lang), r: cooler, n: all.length })}</p>
      <p>{share(d, record, lang)}</p>
      <p className="note">{d.end.note}</p>
      <div className="actions">
        <button type="button" className="primary" onClick={onShare}>
          {d.end.share}
        </button>
        {kind === "daily" ? (
          <a className="button" href={`${home(lang)}?free`}>
            {d.end.unlimited}
          </a>
        ) : (
          <button type="button" onClick={onAgain}>
            {d.end.again}
          </button>
        )}
      </div>
      <p role="status" className="note">
        {status}
      </p>
      {manual && <textarea readOnly value={manual} rows={5} aria-label={d.end.copyFailed} onFocus={(e) => e.target.select()} />}
      {kind === "daily" ? <Countdown text={d.end.next} /> : <p className="note">{d.end.challenge}</p>}
    </section>
  );
}
