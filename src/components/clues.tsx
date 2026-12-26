"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import type { Dict } from "@/i18n";
import { fill } from "@/i18n";
import { num, percent, signed, tonnes } from "@/lib/format";
import type { CountryRecord, Lang } from "@/lib/types";

export interface Compared {
  name: string;
  record: CountryRecord;
}
interface Props {
  d: Dict;
  lang: Lang;
  record: CountryRecord;
  /** a guessed country, drawn over the mystery one */
  other?: Compared;
  /** name for the mystery country: hidden until the round ends */
  name: string;
}

const T0 = 1940;
const E0 = 1920;
const total = (y: number[]) => y.reduce((a, b) => a + b, 0);

/** Diverging scale with a neutral middle, full strength at ±2 °C. The two poles come from CSS so both themes work. */
export function stripeColor(v: number) {
  const k = Math.round(Math.min(1, Math.abs(v) / 2) ** 0.75 * 100);
  return `color-mix(in oklab, var(${v < 0 ? "--cold" : "--warm"}) ${k}%, var(--mid))`;
}

/** Which column of a chart the pointer is over. */
function usePointer(count: number) {
  const [at, setAt] = useState<number | null>(null);
  return {
    at,
    handlers: {
      onPointerMove: (e: React.PointerEvent<Element>) => {
        const box = e.currentTarget.getBoundingClientRect();
        const i = Math.floor(((e.clientX - box.left) / box.width) * count);
        setAt(Math.max(0, Math.min(count - 1, i)));
      },
      onPointerLeave: () => setAt(null),
    },
  };
}

function Stripes({ t, small }: { t: number[]; small?: boolean }) {
  return (
    <div className={small ? "stripes small" : "stripes"} aria-hidden="true">
      {t.map((v, i) => (
        <i key={i} style={{ background: stripeColor(v) }} />
      ))}
    </div>
  );
}

function Temperature({ d, lang, record, other, name }: Props) {
  const p = usePointer(record.t.length);
  const decades = [];
  for (let i = 0; i < record.t.length; i += 10) {
    const mean = (t: number[]) => total(t.slice(i, i + 10)) / t.slice(i, i + 10).length;
    decades.push([`${T0 + i}`, mean(record.t), other && mean(other.record.t)] as const);
  }
  return (
    <>
      <div className="plot" {...p.handlers}>
        <Stripes t={record.t} />
        {other && <Stripes t={other.record.t} small />}
        {p.at !== null && <span className="cursor" style={{ left: `${((p.at + 0.5) / record.t.length) * 100}%` }} />}
      </div>
      <div className="axis" aria-hidden="true">
        {p.at === null ? (
          <>
            <span>1940</span>
            {other && <span>{other.name} ↑</span>}
            <span>2025</span>
          </>
        ) : (
          <span className="readout">
            <b>{T0 + p.at}</b> {signed(record.t[p.at], lang)}
            {other && `, ${other.name} ${signed(other.record.t[p.at], lang)}`}
          </span>
        )}
      </div>
      <div className="sr"><table>
        <caption>{d.clue.t.h}</caption>
        <thead>
          <tr>
            <th scope="col">{d.decade}</th>
            <th scope="col">{name}</th>
            {other && <th scope="col">{other.name}</th>}
          </tr>
        </thead>
        <tbody>
          {decades.map(([label, a, b]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{signed(a, lang)}</td>
              {b !== undefined && <td>{signed(b, lang)}</td>}
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}

type Year = [number, number, number, number];
/** Unbroken stretches of years with data. Gaps stay empty: a line across one would invent values. */
function runs(em: (Year | null)[]) {
  const out: [number, Year][][] = [];
  em.forEach((y, i) => {
    if (!y) return;
    if (i && em[i - 1]) out.at(-1)!.push([i, y]);
    else out.push([[i, y]]);
  });
  // A lone year needs some width to be visible.
  return out.map((run) => (run.length > 1 ? run : [[run[0][0] - 0.4, run[0][1]], [run[0][0] + 0.4, run[0][1]]] as [number, Year][]));
}

const FUELS = ["coal", "oil", "gas", "other"] as const;

function Burned({ d, lang, record, other, name }: Props) {
  const { em } = record;
  const p = usePointer(em.length);
  const all = [...em, ...(other?.record.em ?? [])].map((y) => (y ? total(y) : 0));
  // A guess that burned far more leaves the top of the chart, so it cannot flatten the mystery country.
  const own = Math.max(...em.map((y) => (y ? total(y) : 0)));
  const highest = Math.max(...all);
  const max = Math.min(highest, own * 3) || highest || 1;
  const X = (i: number) => (i / (em.length - 1)) * 600;
  const Y = (v: number) => 150 - (v / max) * 146;
  const first = em.findIndex(Boolean);
  const top = (y: number[], k: number) => total(y.slice(0, k + 1));
  const known = runs(em);
  const point = (i: number, v: number) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`;
  const area = (k: number) =>
    known
      .map((run) => {
        const up = run.map(([i, y]) => point(i, top(y, k)));
        const down = [...run].reverse().map(([i, y]) => point(i, k ? top(y, k - 1) : 0));
        return `M${up.join("L")}L${down.join("L")}Z`;
      })
      .join("");
  const line = other && runs(other.record.em).map((run) => `M${run.map(([i, y]) => point(i, total(y))).join("L")}`).join("");
  const shown = p.at === null ? null : em[p.at];
  const shownOther = p.at === null ? null : other?.record.em[p.at];
  return (
    <>
      <div className="ymax" aria-hidden="true">
        {tonnes(max, lang)} t
      </div>
      <div className="plot" {...p.handlers}>
        <svg viewBox="0 0 600 150" preserveAspectRatio="none" className="burned" aria-hidden="true">
          {FUELS.map((f, k) => (
            <path key={f} d={area(k)} fill={`var(--${f})`} />
          ))}
          {line && <path d={line} className="over" />}
        </svg>
        {p.at !== null && <span className="cursor" style={{ left: `${(p.at / (em.length - 1)) * 100}%` }} />}
      </div>
      <div className="axis" aria-hidden="true">
        {p.at === null ? (
          <>
            <span>1920</span>
            <span>2024</span>
          </>
        ) : (
          <span className="readout">
            <b>{E0 + p.at}</b> {shown ? `${tonnes(total(shown), lang)} t` : "–"}
            {other && `, ${other.name} ${shownOther ? `${tonnes(total(shownOther), lang)} t` : "–"}`}
          </span>
        )}
      </div>
      <div className="legend">
        {FUELS.map((f) => (
          <span key={f}>
            <i style={{ background: `var(--${f})` }} />
            {d.fuel[f]}
          </span>
        ))}
        {other && (
          <span>
            <i className="dash" />
            {other.name}
          </span>
        )}
      </div>
      {other && highest > max && <p className="note">{fill(d.clue.e.off, { c: other.name, v: tonnes(highest, lang) })}</p>}
      {first > 0 && <p className="note">{fill(d.clue.e.none, { y: E0 + first })}</p>}
      {known.length > 1 && <p className="note">{d.clue.e.gap}</p>}
      <div className="sr"><table>
        <caption>{`${name}: ${d.clue.e.h}`}</caption>
        <thead>
          <tr>
            <th scope="col">{d.year}</th>
            {FUELS.map((f) => (
              <th scope="col" key={f}>
                {d.fuel[f]}
              </th>
            ))}
            {other && <th scope="col">{other.name}</th>}
          </tr>
        </thead>
        <tbody>
          {em.map((y, i) => {
            const o = other?.record.em[i];
            if ((i % 10 && i !== em.length - 1) || (!y && !o)) return null;
            return (
              <tr key={i}>
                <th scope="row">{E0 + i}</th>
                {FUELS.map((f, k) => (
                  <td key={f}>{y ? `${tonnes(y[k], lang)} t` : "–"}</td>
                ))}
                {other && <td>{o ? `${tonnes(total(o), lang)} t` : "–"}</td>}
              </tr>
            );
          })}
        </tbody>
      </table></div>
    </>
  );
}

function Weather({ d, lang, record, other, name }: Props) {
  const rows = [{ name, record }, ...(other ? [other] : [])];
  const X = (v: number) => ((v + 40) / 90) * 100;
  const rainMax = Math.max(...rows.map((r) => r.record.rain));
  return (
    <div className="rows">
      {rows.map((r, i) => (
        <div key={i} className={i ? "row faded" : "row"}>
          {other && <span className="who">{r.name}</span>}
          <div className="range">
            <span className="zero" style={{ left: `${X(0)}%` }} />
            <span className="bar" style={{ left: `${X(r.record.cold)}%`, right: `${100 - X(r.record.hot)}%` }} />
            <span className="lab" style={{ right: `calc(${100 - X(r.record.cold)}% + 8px)` }}>
              {num(r.record.cold, lang)}°
            </span>
            <span className="lab" style={{ left: `calc(${X(r.record.hot)}% + 8px)` }}>
              {num(r.record.hot, lang)}°
            </span>
          </div>
          <span className="note">{d.clue.w.rain}</span>
          <div className="rain">
            <span className="fill" style={{ width: `${(r.record.rain / rainMax) * 55}%` }} />
            <span>
              {num(r.record.rain, lang)} mm
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

const POWER = [
  ["f", "--ink2"],
  ["r", "--renewable"],
  ["n", "--nuclear"],
] as const;

function Power({ d, lang, record, other, name }: Props) {
  if (!record.elec && !other?.record.elec) return <p className="note">{d.clue.p.none}</p>;
  const rows = [{ name, record }, ...(other ? [other] : [])];
  return (
    <>
      <div className="rows">
        {rows.map((r, i) => (
          <div key={i} className={i ? "row faded" : "row"}>
            {other && <span className="who">{r.name}</span>}
            {r.record.elec ? (
              <>
                <div className="stack">
                  {POWER.map(([k, c]) => r.record.elec![k] > 0 && <span key={k} style={{ flexGrow: r.record.elec![k], background: `var(${c})` }} />)}
                </div>
                <div className="legend">
                  {POWER.map(([k, c]) => (
                    <span key={k}>
                      <i style={{ background: `var(${c})` }} />
                      {d.power[k]} {num(r.record.elec![k], lang)}%
                    </span>
                  ))}
                </div>
                <p className="note">{fill(d.clue.p.top, { s: d.source[r.record.elec.top as keyof Dict["source"]], v: `${num(r.record.elec.topv, lang)}%` })}{r.record.elec.y !== record.elec?.y && ` (${r.record.elec.y})`}</p>
              </>
            ) : (
              <p className="note">{d.clue.p.none}</p>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function Bars({ rows, faded, max }: { max: number; rows: { label: string; value: number; text: string; color: string }[]; faded?: boolean }) {
  return (
    <dl className={faded ? "bars faded" : "bars"}>
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>
            <span className="fill" style={{ width: `${Math.max(0.5, (r.value / (max || 1)) * 70)}%`, background: `var(${r.color})` }} />
            <b>{r.text}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Trade({ d, lang, record, other, name }: Props) {
  const rows = [{ name, record }, ...(other ? [other] : [])];
  return (
    <div className="rows">
      {rows.map((r, i) => (
        <div key={i}>
          {other && <span className="who">{r.name}</span>}
          {r.record.cons ? (
            <Bars
              faded={i > 0}
              max={Math.max(...rows.flatMap((x) => x.record.cons?.slice(1) ?? []))}
              rows={[
                { label: d.clue.c.inside, value: r.record.cons[1], text: `${tonnes(r.record.cons[1], lang)} t`, color: "--ink2" },
                { label: d.clue.c.used, value: r.record.cons[2], text: `${tonnes(r.record.cons[2], lang)} t`, color: "--oil" },
              ]}
            />
          ) : (
            <p className="note">{fill(d.clue.c.none, { v: `${tonnes(r.record.pc, lang)} t` })}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export function Share({ d, lang, record, other, name }: Props) {
  const rows = [{ name, record }, ...(other ? [other] : [])];
  return (
    <div className="rows">
      {rows.map((r, i) => (
        <div key={i}>
          {other && <span className="who">{r.name}</span>}
          <Bars
            faded={i > 0}
            max={Math.max(...rows.flatMap((x) => [x.record.cum, x.record.pop]))}
            rows={[
              { label: d.clue.s.co2, value: r.record.cum, text: percent(r.record.cum, lang), color: "--oil" },
              { label: d.clue.s.people, value: r.record.pop, text: percent(r.record.pop, lang), color: "--ink2" },
            ]}
          />
        </div>
      ))}
    </div>
  );
}

const CHARTS = [Temperature, Burned, Weather, Power, Trade, Share];

export function Clue({ index, isNew, ...props }: Props & { index: number; isNew: boolean }) {
  const { d, record } = props;
  const text = [d.clue.t, d.clue.e, d.clue.w, d.clue.p, d.clue.c, d.clue.s][index];
  const Chart = CHARTS[index];
  const year = index === 3 ? record.elec?.y : index === 4 ? record.cons?.[0] : undefined;
  let sub: ReactNode = fill(text.p, { y: year ?? "" });
  if ((index === 3 || index === 4) && !year) sub = null;
  return (
    <section className={isNew ? "card new" : "card"} id={`clue-${index + 1}`} aria-label={fill(d.clue.count, { n: index + 1 })}>
      <h2>{text.h}</h2>
      {sub && <p className="note">{sub}</p>}
      <Chart {...props} />
    </section>
  );
}
