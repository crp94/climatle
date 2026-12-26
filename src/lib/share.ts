import type { Round } from "./game";
import { isWon, limit } from "./game";

/** Mean temperature of each ten years from 1946 to 2025 as one coloured square. */
export function decadeSquares(t: number[]) {
  const out: string[] = [];
  for (let i = 6; i < t.length; i += 10) {
    const part = t.slice(i, i + 10);
    const v = part.reduce((a, b) => a + b, 0) / part.length;
    out.push(v < -0.25 ? "🟦" : v < 0.25 ? "⬜" : v < 0.75 ? "🟨" : v < 1.25 ? "🟧" : "🟥");
  }
  return out.join("");
}

export function shareText(opts: { round: Round; day?: number; t: number[]; url: string; hardLabel: string; bonus?: boolean[] }) {
  const { round, day, t, url, hardLabel, bonus } = opts;
  const score = `${isWon(round) ? round.turns.length : "X"}/${limit(round)}`;
  const head = `Climatle${day ? ` #${day}` : ""} ${score}${round.hard ? ` (${hardLabel})` : ""}`;
  const extra = bonus ? `\n2050: ${bonus.map((b) => (b ? "✅" : "❌")).join("")}` : "";
  return `${head}\n${decadeSquares(t)}${extra}\n${url}`;
}
