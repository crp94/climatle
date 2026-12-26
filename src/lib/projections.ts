import data from "@/data/projections.json";
import type { Country, CountryRecord, Projection, Spread } from "./types";

const ALL = data as unknown as Record<"land" | "landsea", Record<string, Projection>>;

/** Ocean regions have almost no land, so islands there use the land-and-sea average. */
export const projectionFor = (c: Country) => ALL[c.sea ? "landsea" : "land"][c.region];
export const inRange = (v: number, [low, , high]: Spread) => v >= low && v <= high;

export function bonusScore(c: Country, answer: { low: number; high: number }) {
  const p = projectionFor(c);
  return [inRange(answer.low, p.low.mid), inRange(answer.high, p.high.mid)];
}

/** Observed warming on the baseline that the projections use. */
export function sinceModelBaseline(r: CountryRecord, firstYear = 1940) {
  const mean = (a: number, b: number) => r.t.slice(a - firstYear, b - firstYear + 1).reduce((x, y) => x + y, 0) / (b - a + 1);
  return mean(2016, 2025) - mean(1995, 2014);
}
