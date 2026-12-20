# MyWalk — handoff

**Status:** kit imported as received. No app changes yet. Nothing pushed: Chad ruled "hold, no push yet" on 2026-12-19, so there is no GitHub repo, no Pages site and no live check.

## This session
- Kit (`~/Downloads/mywalk-kit.zip`) copied into the repo root: index.html, d/ (91 files), docs/SPEC.md, test/.
- Intake gate passed in the repo: title string found, d/ holds 91 files, sha256 of graph/dem/base/pois.wasm equal docs/SPEC.md.
- CLAUDE.md written (repo law, Canary, Board room).
- Board ran on the plan. Rulings: Build 1 is four commits v1.00–v1.03; Build 2 starts at v1.04; npm downloads of MapLibre 5.6.0 and three @fontsource Barlow packages approved; CLASSICS changes over 10% distance or 150 m stop for Chad; a red spec threshold is reported, never tuned.

## What's rough
- test/engine.test.js cannot run yet: it requires js/engine.js, which arrives in v1.01.
- The page still loads MapLibre from cdnjs and Barlow from Google Fonts.
- Golden Gate Ferry timetable ended 2026-12-12; BART and SMART end 2027-01-10, Caltrain 2027-01-31, SF Bay Ferry 2027-02-28.
- The network was compiled for cycling; the walking engine has never run on the real d/graph.wasm.
- The code began as someone else's Claude artifact (Fogline). No licence is stated. Origin credit goes in About at v1.00.

## Where the pieces live
- index.html — the whole planner (CSS, markup, engine in `#worker-src`, UI).
- d/ — data as received. docs/SPEC.md — the spec. test/ — synthetic grid builder and engine assertions.

## Next step
v1.00 bare port: proper head, version stamp, origin credit, Playwright harness at 390 and 1194.
