# MyWalk — handoff

**Status:** v1.09 committed locally (start search ignores punctuation); live at https://epicminds-eng.github.io/mywalk/ is v1.08 until Chad approves the next push (public repo epicminds-eng/mywalk, Pages from main / root). `node test/live.test.js` says what is being served. Nothing from v1.05 on has been reported back from the phone yet.

## This round (Chad waived one build per push, 2026-12-19)
Each of the four passes the full gate at its own commit. Only v1.08 reverts cleanly: the others share the start row, the suggestions box, VERSION and this file, so reverting a middle one conflicts and leaves a tree the gate never ran on.
- Later builds, each its own number: Start walk / End walk (adds "an active walk is restored" to Home's launch rule; ends within 25 m of the finish with an 80% high-water mark or half the planned time; a walk older than twice its planned time ends at launch); cross-street search; the Golden Gate west sidewalk barred by name. "Follow the route" and "offline" go back to the board.

## v1.08 Where I am
- A locate button in the map buttons, after "fit". Tap one: a blue dot with a ring the size of the fix's stated accuracy, centred in the part of the map the sheet leaves showing. Tap two: the map follows the dot; dragging the map drops back to showing. Tap three: the dot goes and the watch is stopped. The position is read only while the dot is on.
- Refused, or no fix yet: one sentence in the toast and the button returns to idle. A passing "position unavailable" once the dot shows keeps the dot (found in the emulator: it fires between fixes).
- "Start from my location" leads the start field's box only (not stops, not the map's tap menu, which the spec had). Return never picks it. The start is saved like any other under the label "My location", never a street name; a fix rougher than 100 m is refused with its figure.
- `--here` is a new colour in all three theme blocks; blue means the walker's position and nothing else. The dot sits under the pins, so at the start itself only its ring shows.
- ui.test.js: `whereIAm` pass at 390 and 1194, 16 checks, with the Ferry Building and Coit Tower as the browser's position; 17 mutants.

## v1.07 Home · v1.06 start search · v1.05 icon
- Home: `fogline:home` holds a longitude and a latitude only; the field reads "Home"; the start row's button sets, returns, and with two taps forgets; a launch or a return after 30 minutes away (`fogline:seen`) opens on Home as a fresh walk.
- Search: a no-match note with the pick glyph; a leading all-digit word dropped only when nothing else matched; from v1.09 punctuation is ignored on both sides ("123 market st." finds Market Street, "fishermans wharf" finds Fisherman's Wharf; a typed latitude, longitude still works). A road is one stored point, not a door. Exact-address lookup is skipped for now (Chad).
- Icon: icons/icon.svg byte for byte; PNGs drawn from it and compared pixel for pixel; "any"; the header keeps the asphalt mark.

## What's rough
- Home's 30-minute rule needs the app closed for half an hour to see. Re-adding the app for the new icon clears its storage, Home included.
- A saved walk or GPX export of a walk from Home or from "My location" carries the route's own coordinates.
- The zoom (16/15, seen once at v1.03) is parked: not reproduced, not fixed. v1.04's layout fixes were never seen on the phone.
- West sidewalk rule marks 5 of 6 west edges. Golden Gate Ferry timetable ended 2026-12-12. No licence is stated for the original artifact's code.

## Unverified on device
The location prompt and whether iOS asks again at each launch; the dot, follow and drag by finger; "Start from my location" outdoors; Home on a real launch and resume; the no-match note with the keyboard up; the new icon; share sheet; download in the installed app.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, real, icons, ui, live, make-icons). `ONLY=<pass>` runs one UI pass.

## Next step
v1.10 Start walk / End walk (board ask 5): the dot and follow come on at Start, the screen is kept awake with a plain line when it cannot be, and a way back to following after a drag. Then Chad's approval for a push.
