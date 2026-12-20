# MyWalk — handoff

**Status:** v1.10 (Start walk / End walk) and v1.09 (start search ignores punctuation) are committed locally; live at https://epicminds-eng.github.io/mywalk/ is v1.08 until Chad approves the next push (public repo epicminds-eng/mywalk, Pages from main / root). `node test/live.test.js` says what is being served. Nothing from v1.05 on has been reported back from the phone yet.

## v1.10 Start walk / End walk (board ask 5; Chad's rulings, the chair's where he had not ruled)
- One button leads the selected route's pane and swaps in place: Start walk, End walk, "Tap again to end" (two taps within 4 s). The export button keeps its accent; creative wanted it quieted, which is Chad's call.
- Start freezes the route and its plan in `fogline:walk` (written once, about 5 KB for 2 mi) and progress in `fogline:walkp`. A relaunch redraws that route as it was, plans nothing, and asks for the position and the screen lock again without a tap.
- The summary line of the collapsed sheet and a line above the button read "Walking · 1.2 of 4.0 mi". The mark only moves forward, at most 120 m plus 1.5 m/s since the last fix that matched the route.
- Ends: two taps; arrival (fix good to 50 m, within 25 m of the finish, the start left by 50 m, and 80% covered or half the planned time gone); or by itself at twice the planned time, checked at launch and on every return. A late end keeps its plan; Home's rule is skipped for that open.
- Home's 30-minute rule waits while a walk is on, at launch and on return (contrarian found it would have reset the start mid-walk).
- The dot and follow come on at Start. During a walk the locate button never puts the dot away; a drag, "fit", a turn or a flyover leaves follow, the button turns solid blue ("Follow me again") and one sentence says so once.
- Screen awake: asked for at Start, at relaunch, on return and when the phone lets it go; released at every ending. If it is refused or missing, one line under End walk says so.
- Plan controls (stops, shape, target, setup, cards, More ideas, Walks, classics) are inert during a walk; a tap on one says "End the walk to change the plan." Reverse answers the same. Save, export and Flyover still work.
- Location refused: the walk still starts, one sentence, no dot. No fix yet: it keeps listening.
- ui.test.js: `walk` pass at 390 and 1194 with a stand-in position, screen lock and clock; 60 mutants. The first mutant run caught three weak fixtures (a reload renews the last-used stamp; a loop that passes its own start let the 80% rule stand in for the time rule), all fixed.

## Earlier builds
- v1.09 search ignores punctuation. v1.08 Where I am (dot, follow, "Start from my location", `--here` blue). v1.07 Home (`fogline:home` holds a longitude and a latitude only). v1.06 no-match note and house-number strip. v1.05 icon from icons/icon.svg.
- Exact-address lookup is skipped for now (Chad). Cross-street search and the Golden Gate west sidewalk barred by name are later builds; turn prompts ("Follow the route") and offline go back to the board.

## What's rough
- End walk is out of sight when the sheet is collapsed (only the "Walking" line shows); nothing was added there.
- Held controls look the same as live ones; only the sentence says they are held.
- A runner who outpaces 1.5 m/s while the phone is locked can leave the mark behind; arrival then waits for half the planned time or a tap.
- A walk in progress cannot be reloaded without the 10.9 MB of map data arriving again (no offline yet), so a relaunch on weak signal can sit on the loading panel with End walk out of reach.
- The zoom (16/15, seen once at v1.03) is parked. West sidewalk rule marks 5 of 6 west edges. Golden Gate Ferry timetable ended 2026-12-12. No licence is stated for the original artifact's code.

## Unverified on device
Everything in v1.10: the screen staying awake in the installed app (the contrarian seat read WebKit bug 254545 as fixed for home-screen apps in iOS 18.4; not checked here, older versions unknown), whether the position resumes after the phone was locked, the location prompt at a relaunch with no tap, pocket touches, fix accuracy at the door, the blue button by finger. Also still: the dot and follow, "Start from my location" outdoors, Home on a real launch, the new icon, share sheet, download in the installed app.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, real, icons, ui, live, make-icons). `ONLY=<pass>` runs one UI pass; `WIDTH=390` with `ONLY=walk` runs it at one width.

## Next step
Chad's approval to push v1.09 and v1.10, then `node test/live.test.js`. Phone check: read the iOS version first; start a walk indoors; lock the phone mid-walk and unlock; force-quit and reopen; tap a turn while following; finish a loop.
