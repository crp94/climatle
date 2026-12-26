import type { Round } from "./game";
import { isOver, isWon } from "./game";

export interface Tally {
  played: number;
  won: number;
  currentStreak: number;
  maxStreak: number;
}
export const EMPTY: Tally = { played: 0, won: 0, currentStreak: 0, maxStreak: 0 };

export function addResult(t: Tally, won: boolean): Tally {
  const currentStreak = won ? t.currentStreak + 1 : 0;
  return { played: t.played + 1, won: t.won + (won ? 1 : 0), currentStreak, maxStreak: Math.max(t.maxStreak, currentStreak) };
}

/** Daily figures come straight from the saved rounds, so they cannot drift apart from them. */
export function dailyStats(rounds: Record<string, Round>, today: number): Tally & { spread: number[] } {
  const spread = [0, 0, 0, 0, 0, 0];
  let played = 0;
  let won = 0;
  const streakDays = new Set<number>();
  for (const [day, r] of Object.entries(rounds)) {
    if (!isOver(r)) continue;
    played++;
    if (!isWon(r)) continue;
    won++;
    spread[r.turns.length - 1]++;
    if (!r.late) streakDays.add(Number(day));
  }
  const back = (from: number) => {
    let n = 0;
    while (streakDays.has(from - n)) n++;
    return n;
  };
  const todays = rounds[today];
  const currentStreak = todays && isOver(todays) ? back(today) : back(today - 1);
  const maxStreak = Math.max(0, ...[...streakDays].map(back));
  return { played, won, currentStreak, maxStreak, spread };
}
