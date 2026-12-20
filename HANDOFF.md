# MyWalk — handoff

**Status:** v1.05 (new app icon) committed locally; live at https://epicminds-eng.github.io/mywalk/ is v1.04 until Chad approves the push (public repo epicminds-eng/mywalk, Pages from main / root). `node test/live.test.js` says what is being served. Chad checked v1.04 on the iPhone on 2026-12-19: the stamp shows and the layout looks right.

## Build order (Chad, 2026-12-19); version numbers are assigned at commit
Home is next. Then start search (no-match line + house-number strip), Where I am (GPS, control in the map buttons), Start walk / End walk. Each its own number when ready: cross-street search (new worker message); the Golden Gate west sidewalk barred by name. "Follow the route" and "offline" go back to the board.
- Home, as ruled: "Set as home" on the current start; one button in the start row; key `fogline:home` with longitude and latitude only; the field reads "Home"; the app opens on Home at launch, except that an unstarted plan is kept if the app was used in the last 30 minutes. The "an active walk is restored" exception is added later, with Start walk.
- Start walk, as ruled: ends by arrival within 25 m of the finish with either an 80% high-water mark or half the planned time elapsed; a walk older than twice its planned time ends at the next launch but keeps its plan.

## v1.05
- icons/icon.svg is Chad's ridge-line drawing, copied byte for byte (8,676 bytes; it carries an Anthropic content-credential block). icon-180, icon-192 and icon-512 are drawn from it by test/make-icons.js: full bleed, no radius, no padding, opaque.
- The manifest declares both icons "any" (the sun passes the maskable safe circle). The favicon is icon-192. The header and loading panel keep the asphalt mark (board ruling).
- New test/icons.test.js redraws the SVG at each size and compares pixels with the committed PNG; it failed on the old icons and passes now. static.test.js: no maskable icon; favicon is a manifest PNG. 9 mutants each red on their own assertion.

## The zoom: parked by Chad
A 16/15 page zoom was seen once in the installed app at v1.03, while testing export. Not reproduced, not fixed. Suspects: body type is 15 px and inputs inherit it (`.stop input`, `#ex-name`, `#sh-url`). Chad will send a screenshot if it happens again. Rules if it is taken up: no fix for an unreproduced cause; never disable pinch zoom.

## What's rough
- v1.04's two layout fixes were found in Chromium and never seen on the phone.
- Distance slider 26 px tall on touch. Theme-colour tags follow the phone. Latin-only Barlow.
- West sidewalk rule marks 5 of 6 west edges; the sixth (284 m, south end) is a walkable dead end.
- Timetables: Golden Gate Ferry ended 2026-12-12; BART, SMART 2027-01-10; Caltrain 2027-01-31; SF Bay Ferry 2027-02-28.
- No licence is stated for the original artifact's code.

## Unverified on device
The new icon on the Home Screen: iOS keeps the old one until the app is removed and added again, and removing it clears the app's stored data. Also share sheet, download in the installed app, touch targets by finger.

## Where the pieces live
index.html · js/engine.js · vendor/ · icons/ (icon.svg + three PNGs) · manifest.webmanifest · d/ (as received) · test/ (serve, pw, syntax, static, mkgraph + engine, real, icons, ui, live, make-icons). Real-network numbers: `node test/real.test.js`.

## Next step
Chad approves the v1.05 push → `node test/live.test.js` → he re-adds the app to see the icon. Then the Home build.
