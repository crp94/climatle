import type { Lang } from "./types";

const cache = new Map<string, Intl.NumberFormat>();
export function num(v: number, lang: Lang, digits = 0) {
  const key = lang + digits;
  if (!cache.has(key)) cache.set(key, new Intl.NumberFormat(lang === "en" ? "en-GB" : lang, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: "always" }));
  return cache.get(key)!.format(v).replace("-", "−");
}
/** 0.12, 1.9, 13 */
export const tonnes = (v: number, lang: Lang) => num(v, lang, v < 1 ? 2 : v < 10 ? 1 : 0);
export const deg = (v: number, lang: Lang, digits = 1) => `${num(v, lang, digits)} °C`;
export const signed = (v: number, lang: Lang) => (v > 0 ? "+" : "") + deg(v, lang);
export function percent(v: number, lang: Lang) {
  if (v > 0 && v < 0.001) return "<" + num(0.001, lang, 3) + "%";
  return num(v, lang, v >= 10 ? 0 : v >= 1 ? 1 : v >= 0.1 ? 2 : 3) + "%";
}
