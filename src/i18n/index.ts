import type { Lang } from "@/lib/types";
import type { Dict } from "./en";
import { en } from "./en";
import { es } from "./es";
import { it } from "./it";

export type { Dict };
export const DICTS: Record<Lang, Dict> = { en, es, it };
export const LANG_NAMES: Record<Lang, string> = { en: "English", es: "Español", it: "Italiano" };
export const home = (lang: Lang) => (lang === "en" ? "/" : `/${lang}`);
export const aboutPath = (lang: Lang) => (lang === "en" ? "/about" : `/${lang}/about`);

export const fill = (s: string, values: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => String(values[k] ?? m));
