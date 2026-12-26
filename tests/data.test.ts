import { createHash } from "node:crypto";
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import order from "@/data/daily.json";
import projections from "@/data/projections.json";
import { COUNTRIES } from "@/lib/countries";
import type { Projection, RecordFile } from "@/lib/types";

const file: RecordFile = JSON.parse(fs.readFileSync("public/data/records.v1.json", "utf8"));

describe("country records", () => {
  it("match the country list one to one", () => {
    expect(Object.keys(file.records).sort()).toEqual(COUNTRIES.map((c) => c.id).sort());
    expect(COUNTRIES).toHaveLength(195);
  });
  it.each(Object.entries(file.records))("%s is complete and plausible", (_, r) => {
    expect(r.t).toHaveLength(86);
    expect(r.em).toHaveLength(105);
    expect(r.t.every((v) => Math.abs(v) < 6)).toBe(true);
    expect(r.hot).toBeGreaterThanOrEqual(r.cold);
    expect(r.hot).toBeLessThan(45);
    expect(r.cold).toBeGreaterThan(-45);
    expect(r.rain).toBeGreaterThan(5);
    expect(r.rain).toBeLessThan(6000);
    expect(r.em.at(-1)!.reduce((a, b) => a + b, 0)).toBeCloseTo(r.pc, 1);
    if (r.elec) expect(Math.abs(r.elec.f + r.elec.r + r.elec.n - 100)).toBeLessThan(1.6);
  });
  it("have shares that add up to no more than the world", () => {
    const sum = (k: "cum" | "pop") => Object.values(file.records).reduce((a, r) => a + r[k], 0);
    expect(sum("pop")).toBeGreaterThan(98);
    expect(sum("pop")).toBeLessThan(100.1);
    expect(sum("cum")).toBeGreaterThan(90);
    expect(sum("cum")).toBeLessThan(100.1);
  });
});

describe("daily order", () => {
  it("never changes for the days already published", () => {
    const published = JSON.stringify(order.slice(0, 965));
    expect(createHash("sha256").update(published).digest("hex")).toBe("604b72f9d1c878e927aadf4f2fd99ce835afb03edf0b460378ed5afb14bd2215");
  });
});

describe("projections", () => {
  it("exist for every country's region, in order and warmer under high emissions", () => {
    const all = projections as unknown as Record<"land" | "landsea", Record<string, Projection>>;
    for (const c of COUNTRIES) {
      const p = all[c.sea ? "landsea" : "land"][c.region];
      expect(p, c.id).toBeDefined();
      expect(p.models).toBe(29);
      for (const s of [p.low.mid, p.low.end, p.high.mid, p.high.end]) expect(s[0] <= s[1] && s[1] <= s[2]).toBe(true);
      expect(p.high.mid[1]).toBeGreaterThan(p.low.mid[1]);
      expect(p.high.end[1]).toBeGreaterThan(p.low.end[1]);
    }
  });
});
