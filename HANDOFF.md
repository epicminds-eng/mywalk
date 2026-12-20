# MyWalk — handoff

**Status:** v1.01 committed locally (engine in its own file, nothing loaded from another host). Nothing pushed: Chad ruled "hold, no push yet" on 2026-12-19, so there is no GitHub repo, no Pages site, and the live check has only run against the local test server.

## This session
- Intake commit, then v1.00 (proper head, version stamp, Fogline credit, test harness).
- v1.01: the engine moved byte for byte from the inline block to js/engine.js; the page starts it as a worker from that file and reports a worker that fails to load. MapLibre GL 5.6.0 (unmodified npm build, BSD-3) and nine Barlow woff2 faces (@fontsource 5.3.1, OFL-1.1) live in vendor/ with their licence texts.
- New test/static.test.js: no outside host, no site-root URL, every named file exists, one engine file, licences present, d/ and the manifest agree both ways. engine.test.js honours ROOT.
- Verified: syntax, static, synthetic engine (33 assertions) and UI at 390 and 1194 all green; both screenshots Read; 22 mutants each went red on their own assertion.

## What's rough
- Only the latin subset of Barlow is vendored; other characters fall back to the system font.
- vendor/maplibre-gl/maplibre-gl.js ends with a source-map comment; the map file is not shipped, so dev tools will log a missing map.
- No icon yet: the browser's /favicon.ico probe is exempted in ui.test.js until v1.02.
- Timetables: Golden Gate Ferry ended 2026-12-12; BART and SMART end 2027-01-10, Caltrain 2027-01-31, SF Bay Ferry 2027-02-28.
- The network was compiled for cycling; the engine has never run on the real d/graph.wasm (v1.03).
- The code began as someone else's Claude artifact; no licence is stated. Publishing is Chad's call.

## Unverified on device
Everything. No phone has opened this build; it is not published.

## Where the pieces live
- index.html — CSS, markup, UI. js/engine.js — routing engine (worker and Node). vendor/ — MapLibre, Barlow. d/ — data as received.
- test/ — serve.js, pw.js, syntax.js, static.test.js, mkgraph.js + engine.test.js, ui.test.js, live.test.js. Mutants and one-off edit scripts live in the session scratchpad.

## Next step
v1.02: manifest, icons, iOS tags, safe areas, touch hit areas, GPX download and share sheet.
