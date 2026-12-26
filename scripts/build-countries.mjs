// Builds src/data/countries.json: names in three languages, map ids, centres and IPCC regions.
//   node scripts/build-countries.mjs   (after build_records.py)
import fs from "node:fs";
import { feature } from "topojson-client";
import { geoArea, geoCentroid, geoContains, geoDistance } from "d3-geo";

const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const { records } = read("public/data/records.v1.json");
const units = read("data-cache/units.json"); // iso3 -> [iso2, m49, subregion]
const world = read("data-cache/world50.json");
const regions = read("data-cache/ipcc/regions.geojson").features;
const shapes = new Map(feature(world, world.objects.countries).features.map((f) => [f.id, f]));

const NAMES = {
  HKG: ["Hong Kong", "Hong Kong", "Hong Kong"],
  MAC: ["Macao", "Macao", "Macao"],
  PSE: ["Palestine", "Palestina", "Palestina"],
  COD: ["DR Congo", "RD Congo", "RD Congo"],
  COG: ["Republic of the Congo", "República del Congo", "Repubblica del Congo"],
  MMR: ["Myanmar", "Myanmar", "Myanmar"],
  TUR: ["Türkiye", "Turquía", "Turchia"],
  CIV: ["Ivory Coast", "Costa de Marfil", "Costa d'Avorio"],
  ATG: ["Antigua and Barbuda", "Antigua y Barbuda", "Antigua e Barbuda"],
};
// Tuvalu is too small for the 1:50m map.
const CENTRES = { TUV: [178.0, -7.5] };

// Turf-style GeoJSON winds the other way to d3; flip any ring that covers over half the globe.
for (const f of regions) {
  if (geoArea(f) > 2 * Math.PI) {
    const flip = (c) => (typeof c[0][0] === "number" ? [...c].reverse() : c.map(flip));
    f.geometry.coordinates = flip(f.geometry.coordinates);
  }
}

function largest(f) {
  if (f.geometry.type !== "MultiPolygon") return f;
  const parts = f.geometry.coordinates.map((coordinates) => ({ type: "Feature", geometry: { type: "Polygon", coordinates } }));
  return parts.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
}

const names = ["en", "es", "it"].map((l) => new Intl.DisplayNames(l, { type: "region" }));
const out = Object.keys(records).map((id) => {
  const [code, m49, subregion] = units[id];
  // Matrioskale v1.0 stores patterns such as "^GB$|^UK$" for the UK and Greece.
  const iso2 = code.match(/[A-Z]{2}/)[0];
  const shape = shapes.get(m49);
  const centre = CENTRES[id] ?? geoCentroid(largest(shape));
  // Land regions first: a small island can sit inside an ocean region and a land one.
  const hits = regions.filter((r) => geoContains(r, centre));
  const region =
    hits.find((r) => r.properties.Type !== "Ocean") ??
    hits[0] ??
    regions.reduce((a, b) => (geoDistance(geoCentroid(b), centre) < geoDistance(geoCentroid(a), centre) ? b : a));
  return {
    id,
    m49,
    ll: centre.map((v) => Math.round(v * 100) / 100).reverse(),
    sub: subregion,
    region: region.properties.Acronym,
    sea: region.properties.Type === "Ocean",
    names: NAMES[id] ?? names.map((n) => n.of(iso2)),
  };
});
fs.writeFileSync("src/data/countries.json", "[\n" + out.map((c) => "  " + JSON.stringify(c)).join(",\n") + "\n]\n");
fs.mkdirSync("public/maps", { recursive: true });
delete world.objects.land;
fs.writeFileSync("public/maps/countries-50m.json", JSON.stringify(world));
console.log(out.length, "countries");
for (const r of [...new Set(out.map((c) => c.region))].sort()) console.log(r, out.filter((c) => c.region === r).map((c) => c.id).join(" "));
console.log([...new Set(out.map((c) => c.sub))].join(" | "));
for (const i of [0, 1, 2]) console.log(out.map((c) => c.names[i]).join(", "));
