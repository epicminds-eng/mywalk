# MyWalk — handoff

**Status:** v1.00 committed locally (bare port). Nothing pushed: Chad ruled "hold, no push yet" on 2026-12-19, so there is no GitHub repo, no Pages site, and the live check has only run against the local test server.

## This session
- Intake commit: the kit as received; gate passed (title, 91 files in d/, four sha256).
- v1.00: the artifact wrapper became a proper `<head>` (host base rules kept word for word), `VERSION` constant, stamp beside the title and in the About fine print, origin credit "Adapted from Fogline, a Claude artifact." linked to the original artifact (Chad's wording and URL), `.nojekyll`.
- Test harness: test/serve.js (static server under /mywalk/), test/pw.js (pinned Chromium from the verify-viewports config), test/ui.test.js (390 and 1194), test/syntax.js, test/live.test.js (post-push check of every served file).
- Verified: syntax.js and ui.test.js green at both widths; both screenshots Read; 16 mutants each went red on their own assertion; live.test.js green on a faithful local copy and red on two changed ones.

## What's rough
- test/engine.test.js cannot run yet: it needs js/engine.js (v1.01). In a scratch dry run the extracted engine passed every synthetic assertion.
- The page still loads MapLibre from cdnjs and Barlow from Google Fonts, so it needs the network.
- No icon yet: the browser's own /favicon.ico probe is exempted in ui.test.js until v1.02 adds icons.
- Timetables: Golden Gate Ferry ended 2026-12-12; BART and SMART end 2027-01-10, Caltrain 2027-01-31, SF Bay Ferry 2027-02-28.
- The network was compiled for cycling; the walking engine has never run on the real d/graph.wasm (v1.03).
- The code began as someone else's Claude artifact; no licence is stated. Publishing is Chad's call.

## Unverified on device
Everything. No phone has opened this build; it is not published.

## Where the pieces live
- index.html — the planner (CSS, markup, engine in `#worker-src`, UI). d/ — data as received. docs/SPEC.md — the spec.
- test/ — harness above, plus mkgraph.js and engine.test.js from the kit. Mutants and one-off edit scripts live in the session scratchpad.

## Next step
v1.01: engine to js/engine.js, MapLibre and Barlow into vendor/, test/static.test.js.
