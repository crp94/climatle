import type { Metadata } from "next";
import { aboutPath, DICTS, home } from "@/i18n";
import type { Lang } from "./types";
import { LANGS } from "./types";

export const SITE = "https://climatle.carlosrodriguezpardo.es";
export const REPO = "https://github.com/crp94/climatle";
const LOCALES: Record<Lang, string> = { en: "en_GB", es: "es_ES", it: "it_IT" };

export function languages(path: (l: Lang) => string) {
  return { ...Object.fromEntries(LANGS.map((l) => [l, SITE + path(l)])), "x-default": SITE + path("en") };
}

export function metadataFor(lang: Lang, page: "home" | "about"): Metadata {
  const d = DICTS[lang];
  const { title, description } = page === "home" ? d : d.about;
  const path = page === "home" ? home : aboutPath;
  return {
    title,
    description,
    applicationName: "Climatle",
    alternates: { canonical: path(lang), languages: languages(path) },
    openGraph: { type: "website", siteName: "Climatle", title, description, url: path(lang), locale: LOCALES[lang], alternateLocale: LANGS.filter((l) => l !== lang).map((l) => LOCALES[l]) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export function jsonLd(lang: Lang) {
  const d = DICTS[lang];
  return {
    "@context": "https://schema.org",
    "@type": ["VideoGame", "WebApplication"],
    name: "Climatle",
    url: SITE + home(lang),
    description: d.description,
    inLanguage: lang,
    genre: ["Puzzle", "Geography", "Educational"],
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: 0, priceCurrency: "EUR" },
    author: { "@type": "Person", name: "Carlos Rodriguez-Pardo", url: "https://carlosrodriguezpardo.es" },
  };
}
