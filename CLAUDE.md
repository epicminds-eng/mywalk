# MyWalk

Bay Area walking route planner. Personal tool, its own look (Barlow type, the asphalt-and-stripe mark, light and dark themes). No EpicMinds brand rules. The spec is docs/SPEC.md.

## Session handoff
- At session start, if HANDOFF.md exists in the repo root, read it before anything else.
- Before every commit, rewrite HANDOFF.md: status line, what changed this session, what's rough, where the pieces live, next step. Keep it under 40 lines. Never delete it.

## Repo law
- One step is one verified commit. The version lives in one constant (`VERSION` in index.html), shows beside the title at every width and in the "About the map data" fine print, and goes up by one per commit that changes the app. Never a commit hash.
- Every URL is relative, so the app works under `/mywalk/`.
- Tests live in `test/` (not `tests/`). Assertions live in files in the repo, never only in a live browser.
- Gate for every step, in one && chain ending in the commit: `node --check` on every JS file and each script pulled out of index.html · `node test/mkgraph.js && node test/engine.test.js` · `node test/real.test.js` · `node test/icons.test.js` · `node test/ui.test.js` (Playwright at 390, 440 and 1194, from the local server in test/serve.js) · HANDOFF.md under 40 lines.
- The app icon's source is icons/icon.svg, copied byte for byte from Chad's file. The three PNGs are only ever written by `node test/make-icons.js`. The header and loading panel keep the asphalt-and-stripe mark.
- Screenshots only with `SHOTS=1`; they land in test/shots/ (ignored by git) and are Read before anything is called looked at.
- Each new assertion is shown red under a mutation, then green. Mutants are built in the session scratchpad and served with `ROOT=<dir>`; never in the repo.
- A spec threshold that goes red is reported with its numbers. Do not tune the engine or loosen the threshold to pass it.
- No loose pixel numbers in new component CSS: use the page's tokens; hairlines stay absolute.
- Keep the `fogline:` localStorage keys, `FOG_MANIFEST`, `FOG_SCHED` and the `fog://` map protocol as they are. The manifest's `url` is Chad's own MyWalk artifact; leave it.
- OpenStreetMap and Protomaps attribution and the Fogline origin credit stay on the page.
- `d/` holds the data as received. Never edit, rename or regenerate a file in it; `test/graph.bin` is synthetic and never deployed.
- Nothing is pushed or published without Chad's word. `git push` is always a standalone command.
- Headless Chromium proves layout only. Install, share sheet, location prompt, wake lock, speech and offline in the installed app are "unverified on device" until Chad taps them.

## Privacy
This repo and its Pages site are public. No home address, street name or home coordinates in any file, test, fixture, screenshot, commit message or HANDOFF.md. Tests use the Ferry Building or another landmark. A place Chad saves in the app stays in his phone's storage and nowhere else. The same goes for the phone's position: the app reads it only while the dot is on or for "Start from my location", never sends it, and tests hand the browser a landmark instead. This is a rule for the person or model writing here; no test can check it, because a test would have to know the place.

## Canary
Start every reply to Chad with his name, "Chad". If a reply doesn't open with it, these rules didn't load.

## Board room
Any ask that adds a tab, sub-tab, section, screen, picker, chip row, navigation row, data source, or new file (notes, tests and scratch excepted), adopts a component from another repo, changes a permission or hook rule, or names a version bump runs /board before editing; a one-line fix that does none of these skips it. A prompt whose first line starts with BOARD-REVIEWED: has already been through the board: run it as written. If /board is not available in this session, do not build: tell Chad to run /board <ask> in a board-room session and paste back the BOARD-REVIEWED: prompt. Builds 3 (follow the route) and 4 (offline) go back to the board before any edit.
