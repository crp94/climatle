import { describe, expect, it } from "vitest";
import { DICTS } from "@/i18n";
import { REGIONS, SUBREGIONS } from "@/i18n/places";
import { COUNTRIES } from "@/lib/countries";

type Node = string | Node[] | { [k: string]: Node };
function flatten(n: Node, path = ""): [string, string][] {
  if (typeof n === "string") return [[path, n]];
  return Object.entries(n).flatMap(([k, v]) => flatten(v, `${path}.${k}`));
}

describe("translations", () => {
  const base = new Map(flatten(DICTS.en));
  it.each(["es", "it"] as const)("%s has the same texts and placeholders as English", (lang) => {
    const other = new Map(flatten(DICTS[lang]));
    expect([...other.keys()]).toEqual([...base.keys()]);
    const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of other) expect(slots(v), k).toEqual(slots(base.get(k)!));
  });
  it("names every region used in the game", () => {
    for (const c of COUNTRIES) {
      expect(SUBREGIONS[c.sub], c.sub).toHaveLength(3);
      expect(REGIONS[c.region], c.region).toHaveLength(3);
    }
  });
});
