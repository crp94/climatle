"use client";

import { LANG_NAMES } from "@/i18n";
import type { Lang } from "@/lib/types";

/** Real links for search engines; on click they keep the round that is open (?d, ?c, ?free). */
export default function Languages({ lang, label, links }: { lang: Lang; label: string; links: { lang: Lang; href: string }[] }) {
  return (
    <nav aria-label={label} className="langs">
      {links.map((l) => (
        <a
          key={l.lang}
          href={l.href}
          hrefLang={l.lang}
          lang={l.lang}
          aria-label={LANG_NAMES[l.lang]}
          aria-current={l.lang === lang ? "true" : undefined}
          onClick={(e) => {
            e.currentTarget.href = l.href + window.location.search;
          }}
        >
          {l.lang.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}
