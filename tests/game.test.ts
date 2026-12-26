import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import order from "@/data/daily.json";
import { exactMatch, COUNTRIES, search } from "@/lib/countries";
import * as g from "@/lib/game";
import { arrow, distanceKm } from "@/lib/geo";
import { decadeSquares, shareText } from "@/lib/share";
import { addResult, dailyStats, EMPTY } from "@/lib/stats";
import { KEYS, loadDaily, loadFree, loadTally } from "@/lib/storage";

const first = (q: string, lang: "en" | "es" | "it" = "en") => search(q, lang)[0]?.id;

describe("search", () => {
  it.each([
    ["laos", "LAO"], ["vietnam", "VNM"], ["south korea", "KOR"], ["north korea", "PRK"], ["usa", "USA"], ["uk", "GBR"],
    ["czechia", "CZE"], ["czech republic", "CZE"], ["eswatini", "SWZ"], ["swaziland", "SWZ"], ["dr congo", "COD"], ["cote d'ivoire", "CIV"],
    ["Côte d’Ivoire", "CIV"], ["ivory", "CIV"], ["turkey", "TUR"], ["holland", "NLD"], ["st lucia", "LCA"], ["St. Kitts and Nevis", "KNA"],
    ["niger", "NER"], ["guinea", "GIN"], ["dominica", "DMA"], ["oman", "OMN"], ["mali", "MLI"], ["sao tome", "STP"],
  ])("%s finds %s", (q, id) => expect(first(q)).toBe(id));
  it.each([
    ["taiwan", "TWN"], ["Taiwán", "TWN"], ["formosa", "TWN"],
    ["palestine", "PSE"], ["palestina", "PSE"], ["state of palestine", "PSE"], ["territorios palestinos", "PSE"], ["gaza", "PSE"],
  ])("%s is accepted for %s", (q, id) => expect(exactMatch(q)?.id).toBe(id));
  it.each(["congo", "korea"])("%s names two countries, so neither is taken", (q) => {
    expect(exactMatch(q)).toBeUndefined();
    expect(search(q, "en")).toHaveLength(2);
  });
  it("works in Spanish and Italian", () => {
    expect(first("alemania", "es")).toBe("DEU");
    expect(first("paises bajos", "es")).toBe("NLD");
    expect(first("costa d'avorio", "it")).toBe("CIV");
    expect(first("svizzera", "it")).toBe("CHE");
  });
  it("finds every country by its own full name in every language", () => {
    for (const c of COUNTRIES) c.names.forEach((n, i) => expect(first(n, (["en", "es", "it"] as const)[i]), n).toBe(c.id));
  });
  it("returns nothing for blanks and nonsense", () => {
    expect(search("  ", "en")).toEqual([]);
    expect(search("zzzz", "en")).toEqual([]);
  });
});

describe("rounds", () => {
  it("opens two clues, then one a turn, and all at the end", () => {
    let r = g.newRound("ESP", false);
    const seen = [g.openClues(r)];
    for (const t of ["FRA", null, "ITA", "DEU", "PRT"]) seen.push(g.openClues((r = g.play(r, t))));
    expect(seen).toEqual([2, 3, 4, 5, 6, 6]);
    expect(g.showsHint(r)).toBe(true);
    r = g.play(r, "ESP");
    expect([g.isWon(r), g.isOver(r), g.showsHint(r)]).toEqual([true, true, false]);
  });
  it("ends after four turns in hard mode and ignores later turns", () => {
    let r = g.newRound("ESP", true);
    for (const t of ["FRA", "ITA", "DEU", null]) r = g.play(r, t);
    expect([g.isOver(r), g.isWon(r)]).toEqual([true, false]);
    expect(g.play(r, "ESP")).toBe(r);
  });
  it("ignores repeated and unknown countries", () => {
    const r = g.play(g.newRound("ESP", false), "FRA");
    expect(g.play(r, "FRA")).toBe(r);
    expect(g.play(r, "XXX")).toBe(r);
  });
  it("uses codes that are unique and do not show the country", () => {
    const codes = COUNTRIES.map((c) => g.challengeCode(c.id));
    expect(new Set(codes).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) expect(g.fromChallengeCode(g.challengeCode(c.id))).toBe(c.id);
    expect(g.fromChallengeCode("nope")).toBeUndefined();
  });
});

describe("daily order", () => {
  it("never changes for the first 965 days", () => {
    const hash = createHash("sha256").update(JSON.stringify((order as string[]).slice(0, 965))).digest("hex");
    expect(hash).toBe("604b72f9d1c878e927aadf4f2fd99ce835afb03edf0b460378ed5afb14bd2215");
  });
  it("only holds known countries, with at least 60 days between repeats where possible", () => {
    const known = new Set(COUNTRIES.map((c) => c.id));
    const last = new Map<string, number>();
    let gap = Infinity;
    (order as string[]).forEach((id, i) => {
      expect(known.has(id)).toBe(true);
      if (last.has(id)) gap = Math.min(gap, i - last.get(id)!);
      last.set(id, i);
    });
    expect(gap).toBeGreaterThanOrEqual(30);
  });
  it("follows the player's calendar, across clock changes and years", () => {
    expect(g.dayNumber(new Date(2026, 11, 26, 0, 1))).toBe(1);
    expect(g.dayNumber(new Date(2026, 11, 26, 23, 59))).toBe(1);
    expect(g.dayNumber(new Date(2027, 0, 1))).toBe(7);
    expect(g.dayNumber(new Date(2027, 2, 28, 12))).toBe(93);
    expect(g.dailyTarget(1)).toBe("GBR");
    expect(g.dailyTarget(order.length + 1)).toBe("GBR");
  });
});

describe("geography", () => {
  it("measures the shortest route", () => {
    expect(distanceKm([0, 0], [0, 0])).toBe(0);
    expect(distanceKm([0, 0], [0, 180])).toBeCloseTo(20015, -1);
    expect(distanceKm([40, -4], [46, 2])).toBeCloseTo(826, -2);
  });
  it("points across the date line", () => {
    expect(arrow([-18, 178], [-14, -172])).toMatch(/[→↗]/);
    expect(arrow([50, 10], [-30, 10])).toBe("↓");
  });
});

describe("statistics", () => {
  const win = (late = false): g.Round => ({ target: "ESP", turns: ["FRA", "ESP"], hard: false, ...(late ? { late } : {}) });
  const loss: g.Round = { target: "ESP", turns: [null, null, null, null, null, null], hard: false };
  it("keeps yesterday's streak alive until today is lost", () => {
    const rounds = { 1: win(), 2: win(), 3: win() };
    expect(dailyStats(rounds, 4)).toMatchObject({ played: 3, won: 3, currentStreak: 3, maxStreak: 3 });
    expect(dailyStats(rounds, 5).currentStreak).toBe(0);
    expect(dailyStats({ ...rounds, 4: loss }, 4)).toMatchObject({ currentStreak: 0, maxStreak: 3 });
    expect(dailyStats({ ...rounds, 4: { ...loss, turns: ["FRA"] } }, 4)).toMatchObject({ played: 3, currentStreak: 3 });
  });
  it("does not count archive games for the streak", () => {
    expect(dailyStats({ 1: win(), 2: win(true), 3: win() }, 3)).toMatchObject({ won: 3, currentStreak: 1, maxStreak: 1 });
  });
  it("adds unlimited results as the first version did", () => {
    const t = addResult(addResult(addResult(EMPTY, true), true), false);
    expect(t).toEqual({ played: 3, won: 2, currentStreak: 0, maxStreak: 2 });
  });
});

describe("saved data", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });
  it("keeps first-version statistics", () => {
    store.set("climatle_stats", '{"played":12,"won":9,"currentStreak":3,"maxStreak":5}');
    expect(loadTally()).toEqual({ played: 12, won: 9, currentStreak: 3, maxStreak: 5 });
  });
  it("carries over a first-version round, oldest guess first", () => {
    store.set(KEYS.oldState, JSON.stringify({ targetCountry: { id: "LUX", stats: [] }, guesses: [{ id: "KEN" }, { id: "PER" }], isGameOver: false }));
    expect(loadFree()).toEqual({ target: "LUX", turns: ["PER", "KEN"], hard: false });
  });
  it("survives damaged values", () => {
    for (const key of Object.values(KEYS)) store.set(key, '{"targetCountry":{"id":');
    expect([loadTally(), loadFree(), loadDaily()]).toEqual([EMPTY, undefined, {}]);
    store.set(KEYS.daily, '{"1":{"target":"XXX","turns":[]},"2":{"target":"ESP","turns":["FRA"]},"x":{"target":"ESP","turns":[]}}');
    expect(loadDaily()).toEqual({ 2: { target: "ESP", turns: ["FRA"], hard: false } });
  });
});

describe("sharing", () => {
  const t = Array.from({ length: 86 }, (_, i) => (i - 46) / 40);
  it("shows the score and the decades but never the country", () => {
    expect([...decadeSquares(t)]).toHaveLength(8);
    const round: g.Round = { target: "ESP", turns: ["FRA", "ESP"], hard: true };
    const text = shareText({ round, day: 5, t, url: "https://x.test/", hardLabel: "hard", bonus: [true, false] });
    expect(text.split("\n")).toEqual(["Climatle #5 2/4 (hard)", decadeSquares(t), "2050: ✅❌", "https://x.test/"]);
    expect(text).not.toMatch(/ESP|Spain|FRA/);
  });
});
