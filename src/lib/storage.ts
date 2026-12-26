import { country } from "./countries";
import type { Round } from "./game";
import { newRound } from "./game";
import type { Tally } from "./stats";
import { EMPTY } from "./stats";

/** Keys from the first version keep their names and shapes, so nobody loses a streak. */
export const KEYS = {
  freeStats: "climatle_stats",
  dark: "climatle_dark_mode",
  hard: "climatle_hard_mode",
  oldState: "climatle_state",
  daily: "climatle_daily",
  free: "climatle_free",
  challenge: "climatle_challenge",
  seenHelp: "climatle_seen_help",
};

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or a full disk: the game still works, it just is not saved.
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function parseRound(v: unknown): Round | undefined {
  if (!isObject(v) || typeof v.target !== "string" || !country(v.target) || !Array.isArray(v.turns)) return undefined;
  if (v.turns.length > 6 || !v.turns.every((t) => t === null || (typeof t === "string" && country(t)))) return undefined;
  const r: Round = { target: v.target, turns: v.turns as (string | null)[], hard: v.hard === true };
  if (v.late === true) r.late = true;
  if (isObject(v.bonus) && Number.isFinite(v.bonus.low) && Number.isFinite(v.bonus.high)) r.bonus = { low: Number(v.bonus.low), high: Number(v.bonus.high) };
  return r;
}

export function loadDaily(): Record<string, Round> {
  const v = read(KEYS.daily);
  const out: Record<string, Round> = {};
  if (isObject(v)) {
    for (const [day, r] of Object.entries(v)) {
      const round = parseRound(r);
      if (round && /^\d+$/.test(day)) out[day] = round;
    }
  }
  return out;
}

export function loadTally(): Tally {
  const v = read(KEYS.freeStats);
  if (!isObject(v)) return EMPTY;
  const n = (k: keyof Tally) => (typeof v[k] === "number" && Number.isFinite(v[k]) && (v[k] as number) >= 0 ? (v[k] as number) : 0);
  return { played: n("played"), won: n("won"), currentStreak: n("currentStreak"), maxStreak: n("maxStreak") };
}

/** The unfinished unlimited round, taken over from the first version if there is one. */
export function loadFree(): Round | undefined {
  const saved = parseRound(read(KEYS.free));
  if (saved) return saved;
  const old = read(KEYS.oldState);
  if (!isObject(old) || old.isGameOver === true || !isObject(old.targetCountry) || !Array.isArray(old.guesses)) return undefined;
  const target = old.targetCountry.id;
  if (typeof target !== "string" || !country(target)) return undefined;
  const turns = old.guesses.map((g) => (isObject(g) ? g.id : undefined)).reverse();
  return parseRound({ ...newRound(target, turns.length < 4 && loadFlag(KEYS.hard, false)), turns });
}

export const loadChallenge = () => parseRound(read(KEYS.challenge));

export function loadFlag(key: string, fallback: boolean) {
  const v = read(key);
  return typeof v === "boolean" ? v : fallback;
}
