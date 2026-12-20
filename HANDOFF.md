# MyWalk — handoff

**Status:** v1.06 committed locally, on top of v1.05 (icon). Live at https://epicminds-eng.github.io/mywalk/ is v1.04 until Chad approves one push for the whole stack (public repo epicminds-eng/mywalk, Pages from main / root). `node test/live.test.js` says what is being served.

## This round (Chad waived one build per push, 2026-12-19)
Four commits, one push, one live check: v1.05 icon · v1.06 start search · v1.07 Home · v1.08 Where I am. Each passes the full gate at its own commit. Only the top commit reverts cleanly: the others share the start row, the suggestions box, VERSION and this file, so reverting a middle one conflicts and leaves a tree the gate never ran on.
- Later builds, each its own number: Start walk / End walk (with the "active walk is restored" exception for Home); cross-street search (new worker message); the Golden Gate west sidewalk barred by name. "Follow the route" and "offline" go back to the board.

## v1.06 start search, first part
- Text that matches nothing now shows one note in the suggestions box, with the pick-on-map glyph: "No match. Tap [pick] beside the field to pick the spot on the map." It is a note, not a button, and it wraps.
- A house number: the text is searched as typed first; only if nothing matches and it begins with an all-digit word is that word dropped ("123 Market St" finds Market Street; "16th Street" and "7 Leaves" are untouched). Rows found that way sit under "Street only, no house numbers" and never show the number.
- A road is stored as one point, so a street row starts the walk on the street, not at a door.
- ui.test.js: `startSearch` pass at 390 and 1194, failing on v1.05; 11 mutants each red on their own assertion. The passes are now one per line in the test's main block.

## v1.05 icon
icons/icon.svg is Chad's drawing, byte for byte; the three PNGs are drawn from it by test/make-icons.js and checked pixel for pixel by test/icons.test.js. Manifest icons are "any". The header keeps the asphalt mark.

## Parked: the zoom
A 16/15 page zoom was seen once in the installed app at v1.03 while testing export. Not reproduced, not fixed. Suspects: 15 px inputs (`.stop input`, `#ex-name`, `#sh-url`). Rules if taken up: no fix for an unreproduced cause; never disable pinch zoom.

## What's rough
- v1.04's two layout fixes were found in Chromium and never seen on the phone.
- Distance slider 26 px tall on touch. Theme-colour tags follow the phone. Latin-only Barlow.
- West sidewalk rule marks 5 of 6 west edges. Timetables: Golden Gate Ferry ended 2026-12-12; BART, SMART 2027-01-10; Caltrain 2027-01-31; SF Bay Ferry 2027-02-28.
- No licence is stated for the original artifact's code.

## Unverified on device
The no-match note and street rows with the phone keyboard up; the new icon (needs the app removed and re-added, which clears its stored data); share sheet; download in the installed app.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, real, icons, ui, live, make-icons).

## Next step
v1.07 Home, then v1.08 Where I am, then Chad's approval for one push.
