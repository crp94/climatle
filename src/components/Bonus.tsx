"use client";

import { useState } from "react";
import type { Dict } from "@/i18n";
import { fill } from "@/i18n";
import { REGIONS } from "@/i18n/places";
import { nameOf } from "@/lib/countries";
import { deg } from "@/lib/format";
import { inRange, projectionFor, sinceModelBaseline } from "@/lib/projections";
import type { Country, CountryRecord, Lang } from "@/lib/types";
import { LANGS } from "@/lib/types";

const MAX = 6;
const pct = (v: number) => `${(Math.max(0, Math.min(MAX, v)) / MAX) * 100}%`;

interface Props {
  d: Dict;
  lang: Lang;
  country: Country;
  record: CountryRecord;
  answer?: { low: number; high: number };
  onAnswer: (a: { low: number; high: number }) => void;
}

export default function Bonus({ d, lang, country, record, answer, onAnswer }: Props) {
  const [low, setLow] = useState(1);
  const [high, setHigh] = useState(1);
  const p = projectionFor(country);
  const name = nameOf(country, lang);
  const paths = [
    { key: "low", h: d.bonus.low, sub: d.bonus.lowSub, value: low, set: setLow, spread: p.low.mid },
    { key: "high", h: d.bonus.high, sub: d.bonus.highSub, value: high, set: setHigh, spread: p.high.mid },
  ] as const;

  return (
    <section className="card projected">
      <p className="tag">{d.bonus.tag}</p>
      <h2>{d.bonus.h}</h2>
      <p>{fill(d.bonus.p, { c: name })}</p>
      <p className="note">
        {fill(d.bonus.region, { r: REGIONS[country.region][LANGS.indexOf(lang)] })} {fill(d.bonus.ref, { c: name, v: deg(sinceModelBaseline(record), lang) })}
      </p>
      {paths.map((s) => {
        const given = answer?.[s.key];
        return (
          <div className="path" key={s.key}>
            <h3 id={`path-${s.key}`}>{s.h}</h3>
            <p className="note">{s.sub}</p>
            {given === undefined ? (
              <div className="slider">
                <input type="range" min={0} max={MAX} step={0.1} value={s.value} aria-labelledby={`path-${s.key}`} aria-valuetext={deg(s.value, lang)} onChange={(e) => s.set(Number(e.target.value))} />
                <output>+{deg(s.value, lang)}</output>
              </div>
            ) : (
              <>
                <div className="spread" aria-hidden="true">
                  <span className="band" style={{ left: pct(s.spread[0]), right: `calc(100% - ${pct(s.spread[2])})` }} />
                  <span className="mid" style={{ left: pct(s.spread[1]) }} />
                  <span className="you" style={{ left: pct(given) }} />
                </div>
                <p>
                  <b>{inRange(given, s.spread) ? `✓ ${d.bonus.hit}` : `✕ ${d.bonus.miss}`}</b>
                  <br />
                  {fill(d.bonus.you, { v: deg(given, lang) })}. {fill(d.bonus.models, { a: deg(s.spread[0], lang), b: deg(s.spread[2], lang), m: deg(s.spread[1], lang) })}.
                </p>
              </>
            )}
          </div>
        );
      })}
      {answer ? (
        <>
          <p>{fill(d.bonus.lesson, { a: deg(p.high.mid[1] - p.low.mid[1], lang), b: deg(p.high.end[1] - p.low.end[1], lang) })}</p>
          <p className="note">{d.bonus.range}</p>
        </>
      ) : (
        <button type="button" className="primary" onClick={() => onAnswer({ low, high })}>
          {d.bonus.check}
        </button>
      )}
    </section>
  );
}
