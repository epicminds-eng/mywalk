# MyWalk — handoff

**Status:** Build 1 is complete locally at v1.03 (intake + four commits). Nothing pushed (Chad: "still no push", 2026-12-19): no GitHub repo, no Pages site, no live check against Pages. No phone has opened it.

## This session
- v1.00 proper head, stamp, Fogline credit, harness · v1.01 js/engine.js, vendor/ · v1.02 manifest, icons, touch targets, real download and share.
- v1.03: test/real.test.js joins the gate. CLASSICS corrected on Chad's rulings: row 1 turnaround moved 99 m to the north end of the East Sidewalk [-122.48061, 37.83234], mi 3.4→3.8; row 2 Fort Point turnaround moved 47 m to sea level [-122.47661, 37.81066]; mi row 3 2.6→2.2, row 4 3.4→3.6, row 5 3.6→3.7, row 6 3.2→3.9 (blurb no longer promises stairways), row 7 4.5→4.6, row 8 3.4→3.6. ui.test.js opens all eight classics in the page.
- Rulings in the tests: real-network speed band is 2.0–3.1 mph (the spec's 2.4 floor predated real signal counts); a there-and-back's turnaround is not a stub.
- Verified at v1.03: syntax, static, synthetic engine, real network, UI at 390 and 1194 plus share and classics passes, all green; screenshots Read; 18 new mutants each red on their own assertion.

## Real network numbers (test/real.test.js)
- 585,426 junctions, 727,984 edges, 73,059 km. Per class: 0:25433 1:476316 2:83217 3:61742 4:27816 5:7162 6:36974 7:6893 8:1271 9:1160. Both direction bits clear: 0.
- Loops 1/2/4/8 mi from the Ferry Building and Alamo Square: 3 routes each, within 3.5% of target, 2.26–2.65 mph door to door (time includes signal waits).
- Welcome Center to Vista Point and back (spec coordinates): East Sidewalk both ways, 4.36 mi.
- Classics, measured / listed mi: Golden Gate Bridge 3.78 / 3.8 · Crissy Field 3.54 / 3.5 · Embarcadero 2.16 / 2.2 · Lands End 3.58 / 3.6 · Golden Gate Park 3.66 / 3.7 · Twin Peaks 3.92 / 3.9 · Sausalito 4.59 / 4.6 (1 boat) · Tennessee Valley 3.62 / 3.6. Every control point within 111 m of the network.

## Known gap: west sidewalk rule (not fixed in v1.03, by ruling)
- `G.westGG` marks 5 of the 6 West Sidewalk bridge edges (1,449 m). The sixth (284 m, south end, lat 37.81033–37.81288) is outside the rule's latitude band and stays walkable as a dead end. A crossing still cannot use the west side.
- Proposed fix for the next build: bar Golden Gate edges by their "West Sidewalk" name as well as by the latitude band, with a real-network assertion that all six west edges are barred and a walk cannot enter any of them.

## What's rough
- Distance slider is 26 px tall on touch; hit boxes can be clipped by a scrolling or rounded parent.
- Theme-colour tags follow the phone, not the page's theme switch. Latin-only Barlow. MapLibre's source-map comment names a file that is not shipped.
- Timetables: Golden Gate Ferry ended 2026-12-12; BART, SMART 2027-01-10; Caltrain 2027-01-31; SF Bay Ferry 2027-02-28. The expiry code is unread.
- The network was compiled for cycling: Twin Peaks goes by road. No licence is stated for the original artifact's code; publishing is Chad's call.

## Unverified on device
Everything: install, icon mask, status bar, safe areas, share sheet, download in the installed app, touch targets by finger.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, real, ui, live, make-icons).

## Next step
Chad decides on publishing, then taps Build 1 on the iPhone. Build 2 (Where I am) starts at v1.04 on his yes. Builds 3 and 4 go back to the board.
