export type Lang = "en" | "es" | "it";
export const LANGS: Lang[] = ["en", "es", "it"];

export interface Country {
  id: string;
  m49: string;
  /** latitude, longitude of the largest landmass */
  ll: [number, number];
  sub: string;
  /** IPCC reference region that holds the centre */
  region: string;
  sea: boolean;
  /** en, es, it */
  names: [string, string, string];
}

/** coal, oil, gas, other: tonnes of CO₂ per person */
export type YearEmissions = [number, number, number, number] | null;

export interface CountryRecord {
  /** yearly temperature minus the 1961–1990 mean, °C */
  t: number[];
  warm: number;
  hot: number;
  cold: number;
  rain: number;
  em: YearEmissions[];
  pc: number;
  /** year, inside its borders, by its consumption: tonnes per person */
  cons: [number, number, number] | null;
  elec: { y: number; f: number; r: number; n: number; top: string; topv: number } | null;
  /** share of all CO₂ ever emitted, % */
  cum: number;
  /** share of people alive, % */
  pop: number;
}

export interface RecordFile {
  firstT: number;
  firstE: number;
  records: Record<string, CountryRecord>;
}

/** 10th percentile, median, 90th percentile of the models */
export type Spread = [number, number, number];
export interface Projection {
  models: number;
  low: { mid: Spread; end: Spread };
  high: { mid: Spread; end: Spread };
}
