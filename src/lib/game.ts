import order from "@/data/daily.json";
import { COUNTRIES, country } from "./countries";

export const CLUES = 6;
export const LIMIT = { normal: 6, hard: 4 };
/** Daily puzzle 1 is this local date. */
const EPOCH = Date.UTC(2026, 11, 26);
const DAY_MS = 86_400_000;

export type Kind = "daily" | "free" | "challenge";

export interface Round {
  target: string;
  /** country ids in order; null is a skip */
  turns: (string | null)[];
  hard: boolean;
  /** daily puzzles played after their own day do not count for the streak */
  late?: boolean;
  /** the player's two answers in the 2050 round, °C */
  bonus?: { low: number; high: number };
}

export const newRound = (target: string, hard: boolean, late = false): Round => ({ target, turns: [], hard, ...(late ? { late } : {}) });

export const limit = (r: Round) => (r.hard ? LIMIT.hard : LIMIT.normal);
export const isWon = (r: Round) => r.turns.at(-1) === r.target;
export const isOver = (r: Round) => isWon(r) || r.turns.length >= limit(r);
export const openClues = (r: Round) => (isOver(r) ? CLUES : Math.min(CLUES, 2 + r.turns.length));
/** On the last normal guess every chart is already open, so a place hint takes over. */
export const showsHint = (r: Round) => !r.hard && !isOver(r) && r.turns.length === limit(r) - 1;

export function play(r: Round, guess: string | null): Round {
  if (isOver(r) || (guess !== null && (r.turns.includes(guess) || !country(guess)))) return r;
  return { ...r, turns: [...r.turns, guess] };
}

/** Number of today's puzzle on the player's own calendar. */
export function dayNumber(now = new Date()) {
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / DAY_MS) + 1;
}
export const dayDate = (day: number) => new Date(EPOCH + (day - 1) * DAY_MS);
export const dailyTarget = (day: number) => (order as string[])[(((day - 1) % order.length) + order.length) % order.length];

export function randomTarget(avoid?: string, random = Math.random) {
  const pool = COUNTRIES.filter((c) => c.id !== avoid);
  return pool[Math.floor(random() * pool.length)].id;
}

/** Short code for challenge links, so that the link does not show the country. */
export function challengeCode(id: string) {
  let h = 0x811c9dc5;
  for (const ch of "climatle:" + id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(36).padStart(7, "0").slice(-6);
}
export const fromChallengeCode = (code: string) => COUNTRIES.find((c) => challengeCode(c.id) === code.toLowerCase())?.id;

/** Pure date arithmetic, so a day is the same everywhere it is shown. */
export const isPast = (day: number, today: number) => day >= 1 && day < today;
