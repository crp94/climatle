import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { ReactNode } from "react";
import "@/app/globals.css";
import { aboutPath, DICTS, home } from "@/i18n";
import { jsonLd, REPO } from "@/lib/site";
import type { Lang } from "@/lib/types";
import { LANGS } from "@/lib/types";
import Game from "./Game";
import Languages from "./Languages";

/** Runs before the first paint so that the saved theme does not flash. Dark is the default, as before. */
const THEME = `try{document.documentElement.dataset.theme=localStorage.getItem("climatle_dark_mode")==="false"?"light":"dark"}catch(e){}`;

export function RootShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} data-theme="dark" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

function Top({ lang, path, heading }: { lang: Lang; path: (l: Lang) => string; heading?: boolean }) {
  const d = DICTS[lang];
  const Name = heading ? "h1" : "p";
  return (
    <header className="top">
      <Name className="brand">
        <a href={home(lang)}>Climatle</a>
      </Name>
      <Languages lang={lang} label={d.nav.language} links={LANGS.map((l) => ({ lang: l, href: path(l) }))} />
    </header>
  );
}

const CARLOS = "https://carlosrodriguezpardo.es";
const OTHER_GAMES = [
  { name: "Architectle", href: "https://architectle.carlosrodriguezpardo.es" },
  { name: "Partido a Partido", href: "https://atletixi.carlosrodriguezpardo.es" },
  { name: "Cityle", href: "https://cityle.carlosrodriguezpardo.es" },
  { name: "GeoFauna", href: "https://geofauna.carlosrodriguezpardo.es" },
  { name: "P-hackle", href: "https://phackle.carlosrodriguezpardo.es" },
  { name: "Slice", href: "https://slice.carlosrodriguezpardo.es" },
  { name: "Tileable", href: "https://tileable.carlosrodriguezpardo.es" },
];

function Bottom({ lang }: { lang: Lang }) {
  const d = DICTS[lang];
  return (
    <footer className="bottom">
      <a href={aboutPath(lang)}>{d.nav.about}</a>
      <span>
        {d.about.credit} <a href={CARLOS}>Carlos Rodriguez-Pardo</a>
      </span>
      <a href={REPO}>GitHub</a>
      <span className="games">
        {d.about.moreGames}
        {OTHER_GAMES.map((game) => (
          <a key={game.href} href={game.href}>
            {game.name}
          </a>
        ))}
      </span>
    </footer>
  );
}

export function HomePage({ lang }: { lang: Lang }) {
  const d = DICTS[lang];
  return (
    <div className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(lang)).replace(/</g, "\\u003c") }} />
      <Top lang={lang} path={home} heading />
      <main>
        <p className="lead">
          <strong>{d.tagline}</strong> {d.intro}
        </p>
        <noscript>
          <p className="card">{d.noscript}</p>
        </noscript>
        <Game lang={lang} />
      </main>
      <Bottom lang={lang} />
    </div>
  );
}

const SOURCES = [
  { name: "Matrioskale v1.0 (Rodriguez-Pardo & Tavoni, 2026)", url: "https://doi.org/10.5281/zenodo.25092141", licence: "CC BY 4.0" },
  { name: "ERA5 monthly averages, Copernicus Climate Change Service. Contains modified Copernicus Climate Change Service information [2026]. Neither the European Commission nor ECMWF is responsible for any use of it.", url: "https://doi.org/10.24381/cds.f17050d7", licence: "CC BY 4.0" },
  { name: "Our World in Data, CO₂ and Greenhouse Gas Emissions (Global Carbon Budget)", url: "https://github.com/owid/co2-data", licence: "CC BY 4.0" },
  { name: "Our World in Data, Energy (Ember, Energy Institute)", url: "https://github.com/owid/energy-data", licence: "CC BY 4.0" },
  { name: "IPCC WGI AR6 Atlas, regional CMIP6 averages (Iturbide et al., 2022)", url: "https://doi.org/10.1038/s41597-022-01739-y", licence: "CC BY 4.0" },
  { name: "Natural Earth, 1:50m countries", url: "https://www.naturalearthdata.com/", licence: "Public domain" },
];

export function AboutPage({ lang }: { lang: Lang }) {
  const d = DICTS[lang];
  return (
    <div className="page">
      <Top lang={lang} path={aboutPath} />
      <main className="prose">
        <h1>{d.about.h}</h1>
        {d.about.sections.map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.p.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
        <section>
          <h2>{d.about.sourcesH}</h2>
          <ul>
            {SOURCES.map((s) => (
              <li key={s.url}>
                <a href={s.url}>{s.name}</a> ({s.licence})
              </li>
            ))}
          </ul>
        </section>
        <p>
          <a className="button primary" href={home(lang)}>
            {d.about.back}
          </a>
        </p>
      </main>
      <Bottom lang={lang} />
    </div>
  );
}
