# MyWalk — handoff

**Status:** v1.02 committed locally. v1.03 is stopped: test/real.test.js (in the working tree, not committed) is red on two spec thresholds and waits on Chad's ruling. Nothing pushed (Chad: "hold, no push yet", 2026-12-19): no GitHub repo, no Pages site.

## This session
- Intake commit, v1.00 (proper head, stamp, Fogline credit, harness), v1.01 (js/engine.js, vendor/), then v1.02.
- v1.02: manifest.webmanifest; icons 180/192/512 drawn from the mark by test/make-icons.js; iOS tags; theme colours from the two `--bg` values; 100dvh, no rubber-band, no text selection on controls; 44 px touch targets (invisible hit boxes, map buttons grow to 44 on touch only); a spacing scale (`--s1`–`--s4`, `--tap`) for new CSS; "Download GPX + TCX" saves a real .zip; "Share GPX" where the phone can share files.
- Verified at v1.02: syntax, static (24), synthetic engine (33), UI at 390 and 1194 plus a stubbed share pass, all green; four screenshots Read; 19 mutants each red on their own assertion.

## Real network — test/real.test.js, exit 1, 4 red lines
- 585,426 junctions, 727,984 edges, 73,059 km. Edges per class: 0:25433 1:476316 2:83217 3:61742 4:27816 5:7162 6:36974 7:6893 8:1271 9:1160. Both direction bits clear: 0.
- Loops of 1/2/4/8 mi from the Ferry Building and Alamo Square: 3 routes each, all within 3.5% of target.
- RED, speed band 2.4–3.1 mph, 3 of 8 loops: Ferry Building 1 mi (2.31, 2.40, 2.47), Ferry Building 4 mi (2.48, 2.60, 2.26), Alamo Square 4 mi (2.33, 2.45, 2.32). Route time includes signal waits; those routes cross 14–63 signals.
- `G.westGG` marks 5 of the 12 Golden Gate edges (1,449 m, all West Sidewalk). Welcome Center to Vista Point and back: East Sidewalk both ways, 4.36 mi.
- Classics, measured / listed mi: Golden Gate Bridge 4.36 / 3.4 (+28%, RED over 25%) · Crissy Field 4.18 / 3.5 · Embarcadero 2.16 / 2.6 · Lands End 3.58 / 3.4 · Golden Gate Park 3.66 / 3.6 · Twin Peaks 3.92 / 3.2 · Sausalito 4.59 / 4.5 (1 boat) · Tennessee Valley 3.62 / 3.4. Every control point within 111 m of the network.
- Crissy Field's Fort Point point snaps onto the bridge sidewalk 50 m overhead, so the route climbs to the bridge. [-122.47661, 37.81066] (47 m away, at sea level) gives 3.54 mi along the promenade.
- No CLASSICS edit has been made. No engine or threshold change has been made.

## What's rough
- "Stub" is read as: a non-turnaround control point the route walks into and straight back out of. The turnaround of a there-and-back is exempt. Chad has not confirmed this reading.
- The distance slider is still 26 px tall on touch. Hit boxes can be clipped by a scrolling or rounded parent.
- Theme-colour tags follow the phone's setting, not the page's own theme switch.
- Latin-only Barlow; MapLibre's source-map comment points at a file that is not shipped.
- Timetables: Golden Gate Ferry ended 2026-12-12; BART, SMART 2027-01-10; Caltrain 2027-01-31; SF Bay Ferry 2027-02-28. The expiry code is unread.
- No licence is stated for the original artifact's code. Publishing is Chad's call.

## Unverified on device
Everything: install, icon mask, status bar, safe areas, share sheet, download in the installed app, touch targets by finger. Not published.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, ui, live, make-icons, real).

## Next step
Chad rules on the speed band and the CLASSICS table; then v1.03 (real.test.js into the gate, CLASSICS fixes, mutants). Builds 3 and 4 go back to the board.
