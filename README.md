# Climatle

A daily puzzle: name the country from its climate record. Play it at [climatle.carlosrodriguezpardo.es](https://climatle.carlosrodriguezpardo.es), in English, Spanish or Italian.

You start with a country's temperature since 1940 and what it burned since 1920. Each guess opens another clue, up to six, and draws the country you guessed over the mystery one. The ending shows the country on a map, with its share of all CO₂ ever emitted next to its share of the world's people. A bonus round asks how warm the region gets by 2041–2060 on a low and a high emissions path.

There is no account and no server: results stay in the browser.

## Run it

Needs Node 22 or later.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Rules, saved games, data and translations |
| `npm run e2e` | Browser tests on a desktop and a phone size (run `npm run build` first) |
| `npm run lint`, `npm run typecheck` | Static checks |

## Where things are

| Path | Contents |
| --- | --- |
| `src/lib` | Rules, storage, distances, sharing: no React |
| `src/components` | The clues, ending, bonus round and dialogs |
| `src/i18n` | All text, one file per language |
| `src/data`, `public/data`, `public/maps` | Generated data: do not edit by hand |
| `scripts` | The data pipeline |

## Data

```bash
uv run scripts/build_records.py
```

```bash
node scripts/build-countries.mjs
```

```bash
node scripts/build-schedule.mjs
```

The first command downloads about 100 MB to `data-cache/`. The last one only adds days to the end of the schedule. **Never reorder `src/data/daily.json`**: every past puzzle, share link and streak depends on it.

| Source | Used for | Licence |
| --- | --- | --- |
| [Matrioskale v1.0](https://doi.org/10.5281/zenodo.25092141), from ERA5 | Temperature, rain | CC BY 4.0 |
| [Our World in Data CO₂](https://github.com/owid/co2-data), from the Global Carbon Budget | Emissions, population | CC BY 4.0 |
| [Our World in Data energy](https://github.com/owid/energy-data), from Ember and the Energy Institute | Electricity | CC BY 4.0 |
| [IPCC WGI AR6 Atlas](https://doi.org/10.1038/s41597-022-01739-y), CMIP6 regional means | Bonus round (projections) | CC BY 4.0 |
| [Natural Earth](https://www.naturalearthdata.com/) through [world-atlas](https://github.com/topojson/world-atlas) | Map | Public domain |

Contains modified Copernicus Climate Change Service information [2026]. Neither the European Commission nor ECMWF is responsible for any use of it. We thank the World Climate Research Programme and the climate modelling groups for CMIP6. The game's [About page](https://climatle.carlosrodriguezpardo.es/about) explains the limits of each source.

The code is under the [MIT licence](LICENSE).
