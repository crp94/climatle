import type { MetadataRoute } from "next";
import { aboutPath, home } from "@/i18n";
import { languages, SITE } from "@/lib/site";
import { LANGS } from "@/lib/types";

export default function sitemap(): MetadataRoute.Sitemap {
  return [home, aboutPath].flatMap((path) => LANGS.map((l) => ({ url: SITE + path(l), alternates: { languages: languages(path) } })));
}
