# MyWalk — handoff

**Status:** v1.04 pushed on Chad's approval, 2026-12-19: two layout defects found in Chromium, neither seen on the phone. Live at https://epicminds-eng.github.io/mywalk/ (public repo epicminds-eng/mywalk, Pages from main / root); `node test/live.test.js` says what is being served. Chad's phone bug, a 16/15 page zoom in the installed app, is NOT reproduced and NOT fixed.

## Build order (board + Chad, 2026-12-19); version numbers are assigned at commit
Icon → start search (no-match line + house-number strip) → Where I am (GPS, control in the map buttons) → Start walk / End walk → Home. Each its own number when ready: the zoom fix once reproduced; cross-street search (new worker message); the Golden Gate west sidewalk barred by name. "Follow the route" and "offline" go back to the board.
- Rulings for later builds: an unstarted plan survives a relaunch if the app was used in the last 30 minutes; a walk ends by arrival within 25 m of the finish with either an 80% high-water mark or half the planned time elapsed; a walk older than twice its planned time ends at the next launch but keeps its plan; Home is one button in the start row, key `fogline:home`, longitude and latitude only, the field reads "Home".

## v1.04
- Page one inset too tall. Measured with a simulated top inset: v1.02 made the body a full screen tall inside a root already padded by the inset, so v1.03 was 903 px tall on an 844 px screen and scrolled 59 px. Fix: only the root takes 100dvh. Map controls, attribution, layers, toast, flyover bar and coach move down by the inset once, through the root padding.
- Tap menu widens the page. The map's tap menu is centred by a transform and the shared "drop" entrance replaced it, so on a tap right of centre the menu began half its width to the right: 490 px wide on a 390 px screen for 140 ms. Its resting clamp was 5 px short. Fix: its own entrance, a clamp from its real width, and `#app` cuts off anything past its edge.
- ui.test.js: `safeAreas` and `pageWidth` passes at 390 × 844 and 440 × 956 (Chad's screen); the main pass also runs at 440. Both new passes fail on v1.03. 9 of 10 mutants red; the tenth aims at an environment guard no page change can trip.
- CLAUDE.md: privacy rule.

## The open zoom (its own later build)
- Chad's screenshots (1320 px wide): clean at launch; zoomed 16/15 with the zoom-in button under the status bar in the bug report, taken while he was testing export; NOT zoomed with the start field focused, text selected, keyboard up.
- Suspects, none reproduced: body type is 15 px and every input inherits it, so `.stop input`, the export name field `#ex-name` and the share link field `#sh-url` can each trigger iOS's focus zoom. Chad is running phone checks 1–7 and will report which zoom.
- Rules: no fix for an unreproduced cause; never disable pinch zoom.

## What's rough
- Nothing in v1.04 was confirmed on iOS; the Simulator needs Xcode's setup. With status-bar style "default" the phone may report a zero top inset, in which case the first defect never occurred there.
- Distance slider 26 px tall on touch. Theme-colour tags follow the phone. Latin-only Barlow.
- West sidewalk rule marks 5 of 6 west edges; the sixth (284 m, south end) is a walkable dead end.
- Timetables: Golden Gate Ferry ended 2026-12-12; BART, SMART 2027-01-10; Caltrain 2027-01-31; SF Bay Ferry 2027-02-28.
- No licence is stated for the original artifact's code.

## Unverified on device
Both v1.04 fixes; install, icon mask, safe areas, share sheet, download in the installed app, touch targets by finger.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, real, ui, live, make-icons). Real-network numbers: `node test/real.test.js`, or HANDOFF.md at 32c2647.

## Next step
Chad reports phone checks 1–7 for the zoom and looks at v1.04 on the iPhone. Then the icon build.
