import data from "@/data/countries.json";
import type { Country, Lang } from "./types";
import { LANGS } from "./types";

export const COUNTRIES = data as unknown as Country[];
const BY_ID = new Map(COUNTRIES.map((c) => [c.id, c]));

export const country = (id: string) => BY_ID.get(id);
export const nameOf = (c: Country, lang: Lang) => c.names[LANGS.indexOf(lang)];

/** Everyday names, former names and abbreviations that the official lists miss. */
const ALIASES: Record<string, string[]> = {
  ARE: ["uae", "emirates", "eau", "emiratos", "emirati"],
  BIH: ["bosnia"],
  BLR: ["bielorrusia", "belarus"],
  CAF: ["car"],
  CHE: ["swiss"],
  CIV: ["cote d'ivoire"],
  COD: ["democratic republic of the congo", "congo kinshasa", "drc", "zaire", "republica democratica del congo", "repubblica democratica del congo"],
  COG: ["congo brazzaville"],
  CPV: ["cabo verde"],
  CZE: ["czech republic", "republica checa", "repubblica ceca"],
  FSM: ["federated states of micronesia"],
  GBR: ["uk", "great britain", "britain", "england", "gran bretana", "inglaterra", "gran bretagna", "inghilterra"],
  KNA: ["st kitts and nevis"],
  KOR: ["republic of korea"],
  LAO: ["lao"],
  MKD: ["macedonia"],
  MMR: ["burma", "birmania"],
  NLD: ["holland", "holanda", "olanda"],
  PRK: ["dprk"],
  PSE: ["state of palestine", "estado de palestina", "stato di palestina", "palestinian territories", "territorios palestinos", "territori palestinesi", "west bank and gaza", "gaza"],
  RUS: ["russian federation"],
  SWZ: ["swaziland", "suazilandia", "swazilandia"],
  TLS: ["east timor", "timor oriental"],
  TWN: ["formosa"],
  TUR: ["turkey", "turkiye"],
  USA: ["usa", "us", "america", "united states of america", "eeuu", "ee uu", "eua"],
  VCT: ["st vincent and the grenadines"],
};

export const normalise = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\bst\b\.?/g, "saint")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const TERMS = COUNTRIES.map((c) => ({
  country: c,
  names: c.names.map(normalise),
  all: [...new Set([...c.names, ...(ALIASES[c.id] ?? [])].map(normalise))],
}));

/** Countries matching a query in any of the game's languages, best match first. */
export function search(query: string, lang: Lang, limit = 8): Country[] {
  const q = normalise(query);
  if (!q) return [];
  const own = LANGS.indexOf(lang);
  const scored: [number, string, Country][] = [];
  for (const { country: c, names, all } of TERMS) {
    let best = Infinity;
    for (const term of all) {
      const rank = term === q ? 0 : term.startsWith(q) ? 2 : term.includes(" " + q) ? 4 : term.includes(q) ? 6 : Infinity;
      best = Math.min(best, rank + (term === names[own] ? 0 : 1));
    }
    if (best < Infinity) scored.push([best, names[own], c]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])).slice(0, limit).map((s) => s[2]);
}

/** The country that a whole word or phrase names, by any name or alias ("uk" is not Ukraine). */
export const exactMatch = (query: string) => {
  const q = normalise(query);
  return q ? TERMS.find((t) => t.all.includes(q))?.country : undefined;
};
