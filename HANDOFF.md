# MyWalk — handoff

**Status:** v1.07 committed locally, on top of v1.05 (icon) and v1.06 (start search). Live at https://epicminds-eng.github.io/mywalk/ is v1.04 until Chad approves one push for the whole stack (public repo epicminds-eng/mywalk, Pages from main / root). `node test/live.test.js` says what is being served.

## This round (Chad waived one build per push, 2026-12-19)
Four commits, one push, one live check: v1.05 icon · v1.06 start search · v1.07 Home · v1.08 Where I am. Each passes the full gate at its own commit. Only the top commit reverts cleanly: the others share the start row, the suggestions box, VERSION and this file.
- Later builds, each its own number: Start walk / End walk (adds "an active walk is restored" to Home's launch rule); cross-street search; the Golden Gate west sidewalk barred by name. "Follow the route" and "offline" go back to the board.

## v1.07 Home
- One place, in this browser's storage only: key `fogline:home`, a longitude and a latitude and nothing else. The start field reads "Home", never a place name.
- The start row's home button (before pick-on-map): no Home, a tap saves the current start; Home set and the start elsewhere, a tap returns to Home and keeps the stops; at Home, the first tap says "tap again" and a second within four seconds forgets it.
- Launch: if the app was last used 30 minutes ago or more (`fogline:seen`, renewed at launch, on every saved plan and when the page is put away), the walk opens on Home as a fresh walk: old stops and a one-way finish are cleared, and it is saved at once. The same rule runs when iOS brings the page back without reloading it. A Home more than 2,500 m from any street is left alone with one sentence.
- ui.test.js: `home` pass at 390 and 1194, 20 checks, all on landmarks (Ferry Building, Alamo Square, Union Square); 18 mutants each red on their own assertion. `ONLY=home` runs one pass alone.

## v1.06 start search · v1.05 icon
- No-match note with the pick-on-map glyph; a leading all-digit word is dropped only when nothing else matched; rows found that way say "Street only, no house numbers". A road is one stored point, not a door.
- icons/icon.svg is Chad's drawing byte for byte; PNGs drawn from it and compared pixel for pixel; manifest icons are "any"; the header keeps the asphalt mark.

## Parked: the zoom
A 16/15 page zoom seen once at v1.03 while testing export. Not reproduced, not fixed. Suspects: 15 px inputs. No fix for an unreproduced cause; never disable pinch zoom.

## What's rough
- Home's 30-minute rule cannot be seen in one sitting on the phone: it needs the app closed for half an hour. Re-adding the app for the new icon clears its storage, Home included.
- A saved walk or a GPX export of a walk from Home carries the route's own coordinates; that is the walk, not a leak by the app.
- v1.04's two layout fixes were never seen on the phone. Distance slider 26 px tall on touch. Latin-only Barlow.
- West sidewalk rule marks 5 of 6 west edges. Golden Gate Ferry timetable ended 2026-12-12; others end Jan–Feb 2027.
- No licence is stated for the original artifact's code.

## Unverified on device
Home on a real launch and on a resume; the no-match note with the keyboard up; the new icon; share sheet; download in the installed app.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, real, icons, ui, live, make-icons).

## Next step
v1.08 Where I am, then Chad's approval for one push.
