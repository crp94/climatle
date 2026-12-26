// Extends src/data/daily.json, the fixed order of daily countries.
//   node scripts/build-schedule.mjs [number of cycles to append]
// It only ever appends: entries already in the file are past or current puzzles.
import fs from "node:fs";

const PATH = "src/data/daily.json";
const { records } = JSON.parse(fs.readFileSync("public/data/records.v1.json", "utf8"));
const order = fs.existsSync(PATH) ? JSON.parse(fs.readFileSync(PATH, "utf8")) : [];
const cycles = Number(process.argv[2] ?? 1);
const GAP = 60; // days before a country can come back
const ids = Object.keys(records);
const small = new Set(ids.filter((id) => records[id].pop < 0.02)); // under about 1.6 million people
const OPENING = ["GBR", "BRA", "NOR", "SAU", "IND", "FRA", "AUS", "ZAF", "ISL", "JPN", "UKR", "MEX", "DEU", "KEN"];

let seed = 20261226 + order.length;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

for (let c = 0; c < cycles; c++) {
  const pool = new Set(ids);
  if (!order.length) {
    order.push(...OPENING);
    OPENING.forEach((id) => pool.delete(id));
  }
  while (pool.size) {
    const recent = new Set(order.slice(-GAP));
    let options = [...pool].filter((id) => !recent.has(id));
    if (!options.length) options = [...pool];
    // Avoid two very small countries in a row while there is a choice.
    const calm = small.has(order.at(-1)) ? options.filter((id) => !small.has(id)) : options;
    const from = calm.length ? calm : options;
    const pick = from[Math.floor(random() * from.length)];
    order.push(pick);
    pool.delete(pick);
  }
}
fs.writeFileSync(PATH, JSON.stringify(order) + "\n");
console.log(order.length, "days");
