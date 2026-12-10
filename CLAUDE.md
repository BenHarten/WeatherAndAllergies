# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Local Development

```bash
python3 -m http.server 8000   # or: python3 server.py (same result, see "Legacy" below)
# → http://localhost:8000
```

Everything is static: DWD pollen data is read from `data/dwd-pollen.json` in the repo. Locally that file is only as fresh as your last `git pull` (a bot commits updates to `main` twice a day).

**Mock mode** (mocked Open-Meteo/Geoapify responses):
- URL param: `http://localhost:8000/?mock=true`
- Console: `localStorage.setItem('useMockAPI', 'true')` then reload
- Switch scenario in console: `debugApp.switchScenario('spring_high_pollen')`
- Note: `mock-api.js` still intercepts the old `/api/dwd-pollen` URL, so in mock mode DWD data comes from the real `data/dwd-pollen.json`, not the scenario.

No test suite; verify changes in the browser (headless Chrome works well for scripted checks).

## Architecture

**No build step.** Vanilla JS + CSS, loaded directly by `index.html` via `<script>` tags. UI text is German.

### JS Module Load Order (matters — no bundler)

Scripts are loaded in this order in `index.html`:
1. `api.js` — `CONFIG` (incl. `TIMEZONE`, Geoapify key, defaults) and `APIS` URL builders
2. `data.js` — constants (`WEATHER_CODES`, `POLLEN_NAMES`, `POLLEN_THRESHOLDS`, `MEDICATION_RECOMMENDATIONS`) + pollen level utilities
3. `utils.js` — DOM helpers (`el()`), `getCachedFetch()`, date helpers (`getDateString()`, `getCurrentHour()`, `formatDay*()`), Open-Meteo pollen helpers (`extractOpenMeteoMaxValuesForDay()`, `getOpenMeteoPollenDays()`)
4. `dwd-pollen.js` — DWD client: `isInGermany()` (simplified outline + 8 km border tolerance), `findDWDRegion()` (nearest region centroid), `dwdLevelToNumber()`
5. `mock-data.js` / `mock-api.js` — mock scenarios and `fetch` shim (only active in mock mode)
6. `geocoding.js` — Geoapify geocoding/reverse geocoding
7. `weather.js` / `allergies.js` — fetch/render for the two cards
8. `forecast.js` / `allergy-forecast.js` — forecast modal (daily list → hourly view / pollen day details)
9. `favorites.js` — favorite locations (star toggle + chip bar)
10. `app.js` — `state`, `loadForLocation()`, event listeners, page init
11. `debug.js` — `debugApp` global (only useful in mock mode)

Functions are globals; a script may call functions from later scripts only at runtime, not at load time.

### Data Flow

- `app.js:loadForLocation()` fetches weather and pollen in parallel and ignores responses for a location that is no longer current (fast switching via favorites).
- **Pollen** (`allergies.js:fetchAndParsePollen()`): DWD and Open-Meteo are fetched in parallel; per pollen type the higher value wins.
  - DWD: Germany only (`isInGermany()`), 3 days (today, tomorrow, the day after).
  - Open-Meteo air quality: Europe only, values for ~3 days. Outside coverage it returns all-`null` values; `null` means "no data", never "no pollen".
  - Neither source → card and forecast show "keine Pollendaten verfügbar" (`noData`). The pollen forecast only offers days that have data.
- **Weather**: Open-Meteo forecast, up to 16 days with hourly data.

### Time Zone Convention

All Open-Meteo requests use `CONFIG.TIMEZONE` (`Europe/Berlin`), so API time strings like `2026-12-10T14:00` are Berlin local time.
- Compute "today"/"current hour" with `getDateString()` / `getCurrentHour()` (API time zone), not `new Date()` local methods or `toISOString()` (UTC).
- Match hourly data by date-string prefix (`time.startsWith(dateStr)`), not by parsing into `Date`.
- Format date-only strings with `formatDayName()`/`formatDayDate()`/`formatDayShort()` (they format in UTC to avoid off-by-one labels west of UTC).

### Browser Storage (localStorage — no database)

| Key | Content |
|---|---|
| `lastLocation` | `{lat, lon, name}` reopened on next visit (overwritten by background geolocation) |
| `favoriteLocations` | `[{lat, lon, name}]`, max 10; matched by coords rounded to 3 decimals |
| `useMockAPI` | `'true'` enables mock mode |

Favorites are per browser/device; Safari deletes them after 7 days without a visit.

### Pollen Level Scale

All pollen values (from both DWD and Open-Meteo) are normalized to a shared numeric scale before display:

| Category | Numeric range | Display |
|---|---|---|
| keine | 0 | 0/5 |
| sehr_niedrig | 1–10 | 1/5 |
| niedrig | 11–30 | 2/5 |
| mäßig | 31–80 | 3/5 |
| hoch | 81–150 | 4/5 |
| sehr_hoch | 151+ | 5/5 |

DWD's 0–3 text scale is converted to these numbers in `dwd-pollen.js:dwdLevelToNumber()`.

### Mobile

Below 600px (`css/style.css`): compact location header, favorites as one horizontally scrolling row. Below 480px all `button`s are full width; small inline buttons (star, chips) must override with `width:auto`.

## Deployment

- **Frontend**: GitHub Pages, served from the root of `main`. Pushing to `main` deploys (build takes ~1 min).
- **DWD data**: `data/dwd-pollen.json` is committed by `.github/workflows/fetch-dwd-pollen.yml` (06:00 and 17:00 UTC, or manual dispatch). DWD's endpoint `https://opendata.dwd.de/climate_environment/health/alerts/s31fg.json` sends no CORS headers, so the browser can't fetch it directly; the static copy is served same-origin.
- Because of these bot commits, local `main` falls behind quickly: `git pull --rebase` before pushing.

### Legacy (unused)

From the former Railway proxy setup, no longer used by the app: the `/api/dwd-pollen` proxy route in `server.py`, `Procfile`, `runtime.txt`, `RAILWAY_DEPLOYMENT.md`.
