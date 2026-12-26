# /// script
# requires-python = ">=3.10"
# dependencies = ["pyarrow"]
# ///
"""Builds the game's country records and regional projections from public releases.

    uv run scripts/build_records.py

Downloads go to data-cache/ (not committed). Writes:
  public/data/records.v1.json   one record per country (observations only)
  src/data/projections.json     warming by IPCC reference region (projections only)

Observed and projected values are kept in separate files on purpose. Gaps stay null.
"""
import csv, json, pathlib, statistics, subprocess
import pyarrow.parquet as pq

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / "data-cache"
HF = "https://huggingface.co/datasets/crp94/matrioskale/resolve/main"
ATLAS = "https://raw.githubusercontent.com/IPCC-WG1/Atlas/main/datasets-aggregated-regionally/data/CMIP6"
SOURCES = {
    "era5.parquet": f"{HF}/panel/annual/level=l1/domain=climate/source=era5/part-00000.parquet",
    "units.parquet": f"{HF}/units.parquet",
    "owid-co2.csv": "https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv",
    "owid-energy.csv": "https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv",
    "world50.json": "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json",
}
FIRST_T, LAST_T = 1940, 2025
FIRST_E, LAST_E = 1920, 2024
BASE = (1961, 1990)
RECENT = (2016, 2025)
FUELS = ("coal_co2", "oil_co2", "gas_co2")
POWER = ("coal", "gas", "oil", "nuclear", "hydro", "wind", "solar", "biofuel", "other_renewables_exc_biofuel")
# Places in the game besides the UN members.
ALSO = {"HKG", "MAC", "PSE", "TWN"}
# Matrioskale leaves the numeric code of Taiwan blank; this is its id on the Natural Earth map.
MAP_IDS = {"TWN": "158"}


def num(x):
    return float(x) if x not in ("", None) else None


def mean(series, span):
    vals = [series[y] for y in range(span[0], span[1] + 1) if y in series]
    return sum(vals) / len(vals) if len(vals) == span[1] - span[0] + 1 else None


def download():
    CACHE.mkdir(exist_ok=True)
    for name, url in SOURCES.items():
        if not (CACHE / name).exists():
            subprocess.run(["curl", "-sfL", "--compressed", "-o", CACHE / name, url], check=True)
    # For build-countries.mjs, which cannot read Parquet: iso3 -> [iso2, m49, subregion].
    units = pq.read_table(CACHE / "units.parquet", columns=["iso3", "iso2", "m49", "subregion", "intermediate_region"]).to_pylist()
    (CACHE / "units.json").write_text(json.dumps(
        {u["iso3"]: [u["iso2"], u["m49"] or MAP_IDS[u["iso3"]], u["intermediate_region"] or u["subregion"]]
         for u in units if u["iso3"] and (u["m49"] or u["iso3"] in MAP_IDS)}))


def download_projections():
    """Monthly regional means of every CMIP6 model that has all three runs, from the IPCC WGI Atlas (CC BY 4.0)."""
    folder = CACHE / "ipcc"
    if folder.exists():
        return
    folder.mkdir()
    api = "https://api.github.com/repos/IPCC-WG1/Atlas/contents/datasets-aggregated-regionally/data/CMIP6/CMIP6_tas_"
    config = [f'url = "{ATLAS.split("/datasets")[0]}/reference-regions/IPCC-WGI-reference-regions-v4.geojson"\noutput = "regions.geojson"']
    for surface in ("land", "landsea"):
        listing = json.loads(subprocess.run(["curl", "-sfL", api + surface], check=True, capture_output=True).stdout)
        names = [f["name"] for f in listing]
        for n in names:
            model, scenario = n.split("_")[1:3]
            if scenario in ("historical", "ssp126", "ssp370") and all(
                    any(m.startswith(f"CMIP6_{model}_{s}_") for m in names) for s in ("historical", "ssp126", "ssp370")):
                config.append(f'url = "{ATLAS}/CMIP6_tas_{surface}/{n}"\noutput = "{surface}__{n}"')
    subprocess.run(["curl", "-sfL", "--compressed", "--parallel", "--parallel-max", "8", "-K", "-"],
                   input="\n".join(config), text=True, cwd=folder, check=True)


def climate():
    want = ["era5_t2m_mean", "era5_t2m_max", "era5_t2m_min", "era5_tp_sum"]
    table = pq.read_table(CACHE / "era5.parquet", columns=["unit_id", "year", "variable_id", "stat", "value"],
                          filters=[("variable_id", "in", want), ("stat", "==", "mean_aw")])
    out = {}
    for r in table.to_pylist():
        if r["value"] is not None:
            out.setdefault((r["unit_id"], r["variable_id"]), {})[r["year"]] = r["value"]
    return out


def read_csv(name):
    rows = {}
    with open(CACHE / name) as f:
        for r in csv.DictReader(f):
            key = "WLD" if r["country"] == "World" else r["iso_code"]
            if len(key) == 3:
                rows.setdefault(key, {})[int(r["year"])] = r
    return rows


def power_mix(rows):
    """Latest year in which every source is reported and the shares add up."""
    for year in sorted(rows, reverse=True):
        r = rows[year]
        fossil, ren, nuc = (num(r[f"{k}_share_elec"]) for k in ("fossil", "renewables", "nuclear"))
        if fossil is None or ren is None:
            continue
        nuc = nuc or 0
        if year < 2018 or abs(fossil + ren + nuc - 100) > 1.5:
            continue
        parts = {}
        for k in POWER:
            col = "other_renewables_share_elec_exc_biofuel" if k.startswith("other") else f"{k}_share_elec"
            parts[k] = num(r[col]) or 0
        top = max(parts, key=parts.get)
        # "oil" in this source means oil and other fossil fuels
        return {"y": year, "f": round(fossil, 1), "r": round(ren, 1), "n": round(nuc, 1),
                "top": "other" if top.startswith("other") else top, "topv": round(parts[top], 1)}
    return None


def records():
    era, co2, energy = climate(), read_csv("owid-co2.csv"), read_csv("owid-energy.csv")
    world = co2["WLD"][LAST_E]
    units = {u["iso3"]: u for u in pq.read_table(CACHE / "units.parquet").to_pylist() if u["iso3"]}
    out, dropped = {}, {}
    for iso, u in sorted(units.items()):
        if u["status"] != "un_member" and iso not in ALSO:
            continue
        t = era.get((iso, "era5_t2m_mean"), {})
        if any(y not in t for y in range(FIRST_T, LAST_T + 1)):
            dropped[iso] = "temperature"
            continue
        last = co2.get(iso, {}).get(LAST_E)
        if not last or num(last["co2_per_capita"]) is None or not num(last["population"]):
            dropped[iso] = "emissions"
            continue
        base = mean(t, BASE)
        em = []
        for y in range(FIRST_E, LAST_E + 1):
            r = co2[iso].get(y)
            pop, total = (num(r["population"]), num(r["co2"])) if r else (None, None)
            if not pop or total is None:
                em.append(None)
                continue
            fuel = [(num(r[k]) or 0) * 1e6 / pop for k in FUELS]
            total = total * 1e6 / pop
            em.append([round(v, 3) for v in (*fuel, max(0, total - sum(fuel)))])
        cons_year = max((y for y, r in co2[iso].items() if y >= 2020 and num(r["consumption_co2_per_capita"]) is not None), default=None)
        cons = None
        if cons_year:
            r = co2[iso][cons_year]
            cons = [cons_year, round(num(r["co2_per_capita"]), 2), round(num(r["consumption_co2_per_capita"]), 2)]
        period = (1991, 2020)
        out[iso] = {
            "t": [round(t[y] - base, 2) for y in range(FIRST_T, LAST_T + 1)],
            "warm": round(mean(t, RECENT) - base, 2),
            "hot": round(mean(era[(iso, "era5_t2m_max")], period) - 273.15, 1),
            "cold": round(mean(era[(iso, "era5_t2m_min")], period) - 273.15, 1),
            "rain": round(mean(era[(iso, "era5_tp_sum")], period) * 1000),
            "em": em,
            "pc": round(num(last["co2_per_capita"]), 2),
            "cons": cons,
            "elec": power_mix(energy.get(iso, {})),
            "cum": float(f'{100 * num(last["cumulative_co2"]) / num(world["cumulative_co2"]):.3g}'),
            "pop": float(f'{100 * num(last["population"]) / num(world["population"]):.3g}'),
        }
    return out, dropped


def projections():
    """Multi-model median and 10-90% range of regional warming against 1995-2014."""
    folder = CACHE / "ipcc"
    out = {}
    for surface in ("land", "landsea"):
        files = {}
        for p in folder.glob(f"{surface}__CMIP6_*.csv"):
            _, model, scenario, _ = p.stem.split("__")[1].split("_")
            files.setdefault(model, {})[scenario] = p
        warming = {}
        used = 0
        for model, f in sorted(files.items()):
            if not {"historical", "ssp126", "ssp370"} <= f.keys():
                continue
            used += 1
            base = period_means(f["historical"], 1995, 2014)
            for scenario, key in (("ssp126", "low"), ("ssp370", "high")):
                for a, b, when in ((2041, 2060, "mid"), (2081, 2100, "end")):
                    for region, v in period_means(f[scenario], a, b).items():
                        warming.setdefault(region, {}).setdefault((key, when), []).append(v - base[region])
        for region, w in warming.items():
            entry = {"models": used}
            for (key, when), vals in w.items():
                assert len(vals) == used, (region, key, len(vals), used)
                q = statistics.quantiles(vals, n=10, method="inclusive")
                entry.setdefault(key, {})[when] = [round(x, 1) for x in (q[0], statistics.median(vals), q[8])]
            out.setdefault(surface, {})[region] = entry
    return out


def period_means(path, first, last):
    with open(path) as f:
        rows = csv.DictReader(line for line in f if not line.startswith("#"))
        sums, n = {}, 0
        for r in rows:
            if first <= int(r["date"][:4]) <= last:
                n += 1
                for k, v in r.items():
                    if k != "date" and v not in ("NA", "", "NaN"):
                        sums[k] = sums.get(k, 0) + float(v)
    # Two runs stop early (CAMS-CSM1-0 in 2099, IITM-ESM in 2098); accept 18 of 20 years.
    assert n % 12 == 0 and n >= 12 * (last - first - 1), (path.name, n)
    return {k: v / n for k, v in sums.items()}


if __name__ == "__main__":
    download()
    recs, dropped = records()
    target = ROOT / "public/data/records.v1.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps({"firstT": FIRST_T, "firstE": FIRST_E, "records": recs}, separators=(",", ":")))
    print(len(recs), "countries,", target.stat().st_size // 1000, "kB; dropped:", dropped)
    print("no electricity:", [k for k, r in recs.items() if not r["elec"]])
    print("no trade estimate:", sum(not r["cons"] for r in recs.values()))
    download_projections()
    (ROOT / "src/data/projections.json").write_text(json.dumps(projections(), indent=1) + "\n")
    print("projections written")
