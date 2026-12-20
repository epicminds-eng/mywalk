# MyWalk — home-screen app spec

MyWalk is a Bay Area walking route planner (it was called Fogline until Dec 19 2026). It exists today as a Claude artifact (one HTML page plus 91 data files). This repo turns it into an installable web app (PWA) on GitHub Pages that works outside Claude, knows where the phone is, can guide a walk turn by turn, and runs with no signal.

Personal tool. Keep the planner's own look (Barlow type, the asphalt-and-stripe mark, light and dark themes). No EpicMinds brand rules.

## What the kit contains

```
mywalk-kit/
├── index.html            the whole planner as published in the artifact (CSS, markup, engine, UI in one file)
├── d/                    91 data files, gzip payloads with a .wasm suffix
│   ├── graph.wasm        routing network          6,027,007 bytes
│   ├── dem.wasm          elevation grid           2,263,525 bytes
│   ├── base.wasm         basemap tiles, z0–10     2,351,710 bytes
│   ├── pois.wasm         places, cafés, fountains   272,022 bytes
│   ├── c_<x>_<y>.wasm    72 basemap tile packs, z11–13, fetched as the map moves
│   └── g_<font>-<range>.wasm   15 glyph packs for map labels
├── docs/SPEC.md          this file
└── test/
    ├── mkgraph.js        builds a small synthetic street grid in the graph format
    └── engine.test.js    engine assertions against that grid
```

Checksums (sha256) for the grep gate:

```
graph.wasm  fac795ab4a2e72ba241bba2cdf3c3e4624af9c65d669c17f2b0365e55a1792f4
dem.wasm    07e42862f4f1b71fc78069763f86b970706353495e3ac3de11c3899a2341fa85
base.wasm   365c51f51b70fa664c415f698afb9fb44a50dad2437a90690fcbdf62c5d67348
pois.wasm   96503534f50090b00cbe81e19f034b867bfe49eb66e59fe6cce02ee04e0689fa
```

## How the page works (read before editing)

- **One file.** `index.html` holds the styles, the markup, the routing engine and the UI. The engine sits in `<script type="text/plain" id="worker-src">` and is started as a Blob Web Worker. It also runs under Node (`module.exports` at the bottom), which is what the tests use.
- **Artifact wrapper.** The first line (`<!doctype html><html><head>…<style>:root{color-scheme:light…`) and the `<title>` sitting in `<body>` were added by the artifact host. Normalise them into a proper `<head>`.
- **Data loading.** `fetchBin()` fetches a file from `d/` and gunzips it with `DecompressionStream`. `window.FOG_MANIFEST` lists every file. Map tiles, elevation and glyphs reach MapLibre through a custom `fog://` protocol; nothing is fetched from a tile server.
- **Outside dependencies.** MapLibre GL 5.6.0 from cdnjs, and the Barlow / Barlow Condensed / Barlow Semi Condensed families from Google Fonts. Both must be vendored for offline use.
- **Claude-only hooks.** `window.claude.use('downloads' | 'sample' | 'db')` fill `cap.dl`, `cap.sample`, `cap.db`. Outside Claude all three stay null: the "Describe a walk" box and Share button hide themselves, and export falls back to copy-to-clipboard.
- **Engine messages** (main thread → worker): `init`, `profile`, `snap`, `plan`, `cancel`, `streets`, `network`, `analyze`, `reroute`. `rpc({ t: 'reroute', req: { ctrl: [vertex…], meta } })` routes through explicit vertices and is the call follow mode needs for "reroute from here".
- **A route object** carries parallel arrays per point: `xs`, `ys` (degrees × 1e5, integers), `zs` (m), `ds` (metres from the start), `ts` (seconds from the start), plus `cues: [{ d, i, type, name }]`, `climbs`, `stats`, `ctrl`, `ctrlIdx`. `nearestIdx(r, lon, lat)` and `posAt(r, d)` already exist in the UI code.
- **Stored state.** `localStorage` keys `fogline:plan`, `fogline:ui`, `fogline:rides`. Keep them, old prefix and all. Internal names such as `FOG_MANIFEST`, `FOG_SCHED` and the `fog://` map protocol also stay.
- **Phone layout** already exists: at ≤820 px the planner is a bottom sheet with three snap heights (`initSheet`, `setSheet`).

## Known limits to carry into HANDOFF.md

- The routing network was compiled for cycling. Foot-only trails and some stairways may be missing. Rebuilding the data for walking is its own later project.
- The engine changes for walking were tested only on the synthetic grid in `test/`, never on the real `graph.wasm`. Build 1 closes that.
- Ferry and train timetables are baked into `window.FOG_SCHED` and run out between Dec 2026 and Feb 2027; past the end the page assumes the last pattern and says so. Refreshing them is a later build.
- The code and data build started life as someone else's Claude artifact. OpenStreetMap and Protomaps attribution is on the page and must stay.

## Builds

One Claude Code session, one verified commit per build, version stamp bumped each time. Run them back to back; Chad checks all four on the phone at the end.

### Build 1 — v1.00 · Port and install

Goal: the planner, unchanged in behaviour, running at `https://epicminds-eng.github.io/mywalk/` and installable from Safari's Share → Add to Home Screen.

- Repo layout: `index.html`, `js/engine.js` (the worker source moved out of the text/plain script so tests and the page load the same file), `d/`, `vendor/` (MapLibre + its licence, Barlow woff2 files), `icons/`, `manifest.webmanifest`, `test/`, `docs/`, `CLAUDE.md`, `HANDOFF.md`.
- Every URL relative, so the app works under `/mywalk/`.
- Web manifest (`display: standalone`, name "MyWalk", theme colours for light and dark), apple-touch-icon and iOS meta tags, icons at 180 / 192 / 512 drawn from the existing `.mark` (asphalt square, white stripe, dashed yellow line).
- Standalone polish: safe-area insets top and bottom, `100dvh`, no rubber-band scroll behind the sheet, no text selection on controls, tap targets ≥ 44 px.
- Export without Claude: "Download GPX + TCX" saves a real file (Blob + `a[download]`), and on phones offers the share sheet (`navigator.share` with files) so a GPX can go straight to another app. Leave the Ask box and Share-link code dormant.
- Version stamp `v1.00` visible in the header on every width (the subtitle is hidden on phones today, so place the stamp where it shows) and in the "About the map data" fine print.
- Remove the artifact-only "Download the app kit" control if present.
- **Real-network check** (`test/real.test.js`, gunzips `d/graph.wasm`). Report every number in HANDOFF.md:
  - Edge counts per class (`eattr & 15`) and how many edges have both direction bits (9, 10) clear.
  - Loops of 1, 2, 4 and 8 mi from the Ferry Building (−122.3937, 37.7955) and from Alamo Square (−122.4346, 37.7764): at least two routes each, within 10% of the target, 2.4–3.1 mph for a 3 mph walker.
  - `G.westGG`: how many Golden Gate edges it marks. A there-and-back from the Welcome Center (−122.4750, 37.8078) to Vista Point (−122.4795, 37.8325) must use one sidewalk both ways. If nothing is marked, say so; do not guess a fix.
  - Each of the eight `CLASSICS`: routes, lands within 25% of its listed `mi`, and has no stub longer than 150 m at a control point. Correct `pts` and `mi` where the real network disagrees, and list what changed.
- Tests: `node test/mkgraph.js && node test/engine.test.js` (synthetic) and `node test/real.test.js`.

### Build 2 — v1.01 · Where I am

- Locate button in the map controls. First tap asks for location, then shows a blue dot with an accuracy ring and centres the map; second tap follows the dot; dragging the map stops following.
- "Start from my location" as the first suggestion in the start field and in the map's tap menu.
- Permission denied or no fix: one plain sentence in the toast, button returns to idle. Never block planning.
- `watchPosition` only while the dot is on or follow mode is running; clear it otherwise.
- Verify with Playwright's `setGeolocation`.

### Build 3 — v1.02 · Follow the route

- "Start walk" on the selected route. The sheet drops to its low snap and shows: next turn (icon, text, distance to it), distance and time remaining, and Stop.
- Progress = the route point nearest the fix, searched forward from the last matched index so a loop that crosses itself does not jump.
- Next cue = first cue with `d` beyond progress. Announce at 60 m and at the turn. Optional spoken cues with `speechSynthesis`, off by default, one toggle.
- Off route = more than 40 m from the line for 10 s. Show "Off route" with two choices: "Back to the route" (keep guiding to the nearest point ahead) and "Reroute from here" (`snap` the fix, `reroute` through it and the remaining control points).
- Map follows the dot, north-up by default with a heading-up toggle. Hold a screen wake lock while a walk is running and release it on Stop.
- Arrival within 25 m of the finish ends the walk with distance and time walked.
- State the limit in the UI where the walk starts: guidance runs while the screen is on; a web app cannot track with the phone locked.
- Verify by replaying a route's own points through `setGeolocation`, including an off-route detour.

### Build 4 — v1.03 · Offline

- Service worker: app shell, `js/`, `vendor/`, fonts and icons precached on install; cache-first for `d/`.
- "Download for offline" in the About section: fetches all 91 data files (about 30 MB) into Cache Storage with a progress bar, then shows "Ready offline · v1.03". Call `navigator.storage.persist()`.
- Cache names carry the version. A new version activates on next launch and removes old caches; data files are re-fetched only when the manifest's sizes change.
- Offline behaviour: planning, map, elevation, turn list, follow mode and GPX export all work. Anything that needs the network says so in one line.
- Verify with Playwright: download, `context.setOffline(true)`, reload, plan a 2 mi loop, pan to a new area at z13.

## Conventions

- `HANDOFF.md` ≤ 40 lines, rewritten before every commit.
- Playwright checks at 390 and 1194 wide, saved under `test/`, re-runnable; screenshots only with `SHOTS=1`.
- Assertions live in files in the repo, never only in a live browser.
- No loose pixel numbers in new component CSS: use the page's existing tokens; hairlines stay absolute.
