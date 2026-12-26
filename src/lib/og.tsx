import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { DICTS } from "@/i18n";
import type { Lang, RecordFile } from "./types";

const size = { width: 1200, height: 630 };

/** The same colours as the game's stripes on the dark theme, mixed here because the image has no CSS. */
function color(v: number) {
  const pole = v < 0 ? [51, 140, 237] : [235, 98, 99];
  const k = Math.min(1, Math.abs(v) / 2) ** 0.75;
  return `rgb(${pole.map((c) => Math.round(56 + (c - 56) * k)).join(",")})`;
}

/** A real country's record, unnamed: the picture asks the same question as the game. */
export async function shareImage(lang: Lang) {
  const file: RecordFile = JSON.parse(await readFile(join(process.cwd(), "public/data/records.v1.json"), "utf8"));
  const { t } = file.records.NOR;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#111110", color: "#fff" }}>
        <div style={{ display: "flex", height: 390 }}>
          {t.map((v, i) => (
            <div key={i} style={{ flexGrow: 1, background: color(v) }} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1, padding: "0 64px" }}>
          <div style={{ fontSize: 88, fontWeight: 700, letterSpacing: -2 }}>Climatle</div>
          <div style={{ fontSize: 38, color: "#c3c2b7" }}>{DICTS[lang].tagline}</div>
        </div>
      </div>
    ),
    size,
  );
}
