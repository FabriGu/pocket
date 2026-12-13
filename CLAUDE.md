# pocket

Single-file home-screen web apps that replace commercial apps on Fabrizio's iPhone: gym log, subway arrivals, guitar tuner, chess clock, Citi Bike stations.

**Status:** active. Live at https://fabrigu.github.io/pocket/ (public repo FabriGu/pocket, Pages from `main` root). Redesigned 2026-12-13 (see `DESIGN.md`). Not yet installed on the phone. Current step: see `PROGRESS.md`.

## Run and verify

```
cd ~/Projects/pocket && node test.mjs            # verify: exit 0, "N/N passed". Node built-ins only.
cd ~/Projects/pocket && python3 -m http.server 8765 --bind 127.0.0.1   # then open http://127.0.0.1:8765/
```

No package manager, no lockfile, no build. What is in the repo is what gets served.

## Hard constraints

- One HTML file per app, CSS and JS inline. The only shared files are `sw.js` (iOS will not take an inline service worker) and `icons/*.png`.
- No framework, no npm package, no CDN script, no build step. `test.mjs` fails on any external `<script src>` or stylesheet.
- No server. No accounts. No runtime AI. No API keys: both feeds are keyless.
- Each app keeps its pure logic in `<script id="logic">` (no DOM, no network). `test.mjs` runs that block under Node. New logic goes there, with a test.
- Data stays in `localStorage` on the phone. The repo is meant to be public, so no pinned stations, locations or gym numbers in any file.
- Feeds (checked 2026-12-09, both send `access-control-allow-origin: *`):
  - MTA: `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs` plus `-ace -bdfm -g -jz -nqrw -l -si`. Protobuf, decoded by the hand-written reader in `subway.html`.
  - Citi Bike: `https://gbfs.lyft.com/gbfs/2.3/bkn/en/station_information.json` and `station_status.json`. Not compressed, about 1.9 MB together; station info is cached on the phone for 24 h.
- Storage keys: `pocket.gym.v1`, `pocket.subway.v1`, `pocket.clock.v1`, `pocket.bikes.v1`.

## Gotchas

- **Removing a home-screen icon deletes that app's data.** iOS gives each icon its own storage, separate from Safari. The gym log has Export/Import for this; nothing else holds data worth keeping.
- **Updates show on the second open.** `sw.js` answers from cache and refreshes in the background. Bump `CACHE` in `sw.js` when a file is added to or removed from `FILES`.
- **One missing file in `sw.js` `FILES` breaks offline for every app** (`addAll` is all-or-nothing). `test.mjs` checks each listed file exists.
- Microphone, location, wake lock and the service worker need https. They work on `localhost` on the Mac and on GitHub Pages, not over plain http from the phone on the LAN.
- Subway stations only fetch the feeds of their daytime routes. A train rerouted from another line group will not appear.
- The station list in `subway.html` is a snapshot of the MTA Subway Stations dataset (data.ny.gov `39hk-dx4f`). New or renamed stations need it pasted in again.
- Tuner knobs that need a real phone and guitar: `MIN_RMS` (noise gate) and `YIN_THRESHOLD` at the top of the logic block.
- Gym history is keyed by exercise name. Renaming an exercise in `ROUTINE` orphans its history.
- Needs a current iPhone (iOS 16.4 or later): the code uses `AbortSignal.timeout` and `replaceChildren` without fallbacks.
- The gym log shows today's sets of an exercise on every day tab that contains it (Leg press and Romanian deadlift are in both Lower days). That is intended: history is per exercise.
- Subway does not read `schedule_relationship`, so a trip the feed marks cancelled would still be listed. Not seen in the MTA feed so far.
- Visual identity: one `<style id="base">` block, byte-identical in all six pages (test-enforced). Change it in all six at once; tokens and per-app accents are in `DESIGN.md`. The Outbox app (separate repo) uses the same block with `data-app="outbox"`.
- Icons and launch screens are rendered from `icons/art.html` (Lucide glyphs, ISC, see `THIRD-PARTY.md`).
- Screenshot check: python Playwright (`/opt/homebrew/bin/playwright`, WebKit) at 390x844, light and dark. Keep scripts and shots in the session scratchpad, not the repo.

## Ask me first

- Pushing `main` (it deploys to Pages). Approved for the 2026-12-13 redesign; ask again for later pushes.
- Anything that costs money or needs a key or an account.
- Changing a storage key or the shape of stored data (it would strand the log on the phone).
- Adding a dependency, a CDN link, a build step, a server, or a second file for an app.
- Adding a new app, or removing one.
- Putting any personal data in the repo: stations, addresses, workout numbers.
- Anything on the phone: installing, deleting an app, changing settings.

## Rules from real mistakes

Add a rule each time something goes wrong. Each one names what happened.

1. **A 200 response is not the file you asked for.** The old MTA `Stations.csv` URL answered 200 with an HTML page. Look at the first lines of any download before using it. The same reason `parseFeed` and `compactInfo` throw on wrong-shaped data instead of returning nothing.
2. **`Number(null)` is 0.** The chess clock opened on 1+0 instead of 5+0 because a missing saved preset parsed as preset 0. Check for `null` before converting a stored value.
3. **A "busy" guard must not drop the request.** Pinning a second station while the first was loading returned early and the new station stayed empty for 30 s. If a refresh is running, queue one more.
4. **Check a decoder against something that is not the decoder.** The first cross-check of the protobuf reader was a loose text search that counted bytes inside timestamps and gave nonsense. The test now counts the exact tag bytes (`0x22 0x04` + stop id) and must match the decoded count.
5. **Browser test tools write into the folder the session started in**, not the project. Screenshots landed in another repo. Clean up after a browser pass and never commit those files.
6. From Fabrizio's other projects: sideloaded native apps stop launching when the signing profile expires (chessYou, 2026-12-15). That is why these are web pages. Do not propose a native wrapper.
7. From Fabrizio's other projects: uncommitted work piles up across sessions. Commit after each verified step.
8. **Official data can be wrong.** The MTA station dataset has the two direction labels of 34 St-Hudson Yards (726) swapped. Review caught it; the live feed confirmed it (726N continues to 725N). The row is corrected in `subway.html` and pinned by a test. When the station list is refreshed, re-check every "Last Stop" label against the live feed.
9. **A dictionary keyed by outside text must be `Object.create(null)`.** An imported exercise named `constructor` made the history view call `.push` on a function. Applies to anything keyed by imported or network strings.
10. **A service worker shares its cache storage with every project on the same origin.** The first `activate` deleted every cache that was not ours, which on `fabrigu.github.io` would hit other projects. Only delete caches that start with `pocket-`.
11. **Take the deepest dip, not the first.** Plain YIN read a low E as the E an octave up when the second harmonic was 5x the fundamental, which is what a phone mic does near 82 Hz. `detectPitch` now takes the first dip within `YIN_TOLERANCE` of the deepest one; the test includes that tone shape.
12. **Every write re-reads storage first** (`commit` in `gym.html`). Saving a startup snapshot let a second open copy of the page erase sets logged in the first. Never write `state` back wholesale.
13. **White on a bright accent fails contrast.** White on the gym orange, tuner green, bikes cyan and every dark-mode accent measured 2.6-3.4:1. Each accent now has its own `--on-accent` (dark ink where white fails), and destructive buttons use `--on-bad`. Check any new accent with a contrast calc before shipping.
