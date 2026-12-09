# pocket — PLAN

Single-file home-screen web apps that replace commercial apps on Fabrizio's iPhone. Hosted on GitHub Pages.

**Status:** plan written 2026-12-09, waiting for release. No code yet.

## Verify command

```
cd ~/Projects/pocket && node test.mjs
```

`test.mjs` (Node built-ins only, no npm) pulls the `<script id="logic">` block out of each app's HTML and asserts on the pure functions in it. It also checks that every app is linked from `index.html` and listed in `sw.js`. Exit 0 = pass.

Browser check, done by hand per app: `python3 -m http.server 8000` in the repo, then open `http://localhost:8000/` at iPhone size.

## Non-goals

1. Accounts or login, and any sync between devices.
2. Any framework, npm package or build step. What is in the repo is what is served.
3. Runtime AI. No model calls from any app.

## Locked decisions

1. **One HTML file per app** with CSS and JS inline: `gym.html`, `subway.html`, `tuner.html`, `clock.html`, `bikes.html`, plus `index.html`.
2. **Two shared extras, because iOS needs them as real files:** `sw.js` (a service worker cannot be inline; it is what makes the apps open offline) and one PNG per app in `icons/` (home-screen icon).
3. **No server.** GitHub Pages serves static files. Both data feeds answer the browser directly with `access-control-allow-origin: *` and no key (checked 2026-12-09):
   - MTA: `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs[-ace|-bdfm|-g|-jz|-nqrw|-l|-si]`, protobuf, 10–70 KB each.
   - Citi Bike: `https://gbfs.lyft.com/gbfs/2.3/bkn/en/station_information.json` (800 KB) and `station_status.json` (1 MB).
4. **MTA protobuf is decoded by a small hand-written reader** (varint + length-delimited fields, only the fields needed). No protobuf library.
5. **Data lives in `localStorage`** on the phone. Nothing personal goes in the repo: the repo is public, so pinned stations and gym numbers stay on the device. The station picker reads from a full station list embedded in `subway.html`.
6. **Gym log has Export and Import** (one JSON file through the share sheet). On iOS each home-screen icon has its own storage, and removing the icon deletes it.
7. **Gym log follows `lean-gym-coach/docs/ROUTINE.md` §4 and §6:** Upper A, Lower A, Upper B, Lower B with the listed exercises, set counts and rep ranges. Weights are lb, total load. History is keyed by the exercise actually done, so a swap (for example chest-press machine for bench) keeps its own numbers. Each set row is prefilled with last time's weight and reps; one tap logs it.
8. **Tuner:** autocorrelation on a 4096-sample buffer from `getUserMedia`, standard tuning E2 A2 D3 G3 B3 E4, shows note and cents. Tested in Node with synthesized tones.
9. **Chess clock:** two tap areas, base time + increment presets, pause and reset, screen wake lock.
10. **Bikes v1:** nearest stations by distance from the phone's location, with bikes, e-bikes and docks, a dot map drawn on a canvas, and a tap-through to Apple Maps. No map library and no street tiles.
11. **Pages serves `main` from the repo root.** URL will be `https://fabrigu.github.io/pocket/`.
12. **Never push without asking.** Remote creation and each push are separate asks.

## Steps

0. `git init` in `~/Projects/pocket`; write `CLAUDE.md` (purpose, status, run + verify commands, "Ask me first", "Rules from real mistakes"); `.gitignore`; empty `test.mjs` that passes; `index.html`; `sw.js`. Commit.
1. **Gym log** (`gym.html`): routine data, day picker, set logging, last-time numbers, history view, export/import. Tests: last-time lookup, export→import round trip, swap keeps separate history. Offline check in the browser with the network off.
2. **Subway** (`subway.html`): protobuf reader, embedded station list, pin/unpin, arrivals by direction, refresh every 30 s while visible, "updated N s ago" and a clear error when the feed fails. Tests: decode a saved real feed fixture; arrivals for a known stop.
3. **Tuner** (`tuner.html`): mic permission flow with a visible "mic blocked" state. Tests: 82.41, 110, 196 and 329.63 Hz tones detected within 1 Hz; silence gives no note.
4. **Chess clock** (`clock.html`). Tests: turn switch, increment, flag fall.
5. **Bikes** (`bikes.html`): location permission flow with a "location blocked" state and a manual fallback. Tests: distance sort and status join on a small fixture.
6. Icons, final `index.html`, full `node test.mjs`, browser pass on all five at iPhone size.
7. One `review-adversarial` pass through `~/.claude/skills/delegate/delegate.sh`; fix valid findings; re-run verify.
8. Ask: create the public GitHub repo, push, turn on Pages. Then Fabrizio installs on the phone.
9. Update `CLAUDE.md` with anything learned; `conductor report done`.

Two failed fixes on the same problem → stop and `conductor report question`.

## Needs Fabrizio

| What | When |
|---|---|
| OK to create a **public** GitHub repo `FabriGu/pocket`, push, and turn on Pages. Free. A private repo with Pages needs GitHub Pro ($4/month). | Step 8 |
| On the phone, per app: Safari → Share → Add to Home Screen | After step 8 |
| On the phone: allow microphone (tuner) and location (bikes) | First open |
| On the phone: pick the subway stations to pin | First open |
| Tune a real guitar once and try one real gym session; report anything off | After install |
| Deleting Subway Time, GuitarTuna, ChessClock and Citi Bike from the phone is his call and his tap | Whenever |

Money: $0. Credentials: none (both feeds are keyless; `gh` is already signed in as FabriGu). Data deleted: none.

## Not verifiable from the Mac

Home-screen install, offline launch from the icon, the microphone and location prompts inside a home-screen app, wake lock, and tuner accuracy on a real guitar. These only run on the phone, over HTTPS, so they come after the push.

## Phase 2: visual redesign (added 2026-12-09, from Fabrizio via the orchestrator)

Bar: looks like a shipped iPhone app. One identity across all six pages: system fonts, design tokens, light + dark, safe areas, 44pt targets, native-feeling motion, real icons and launch screens, proper empty states. Design and bulk restyle go through the delegate skill; the orchestrating session verifies by screenshot at 390x844.

Locked decisions:
13. The shared identity is one `<style id="base">` block, byte-identical in all six pages (test-enforced). Still no shared CSS file: one file per app stays.
14. Accent per app: gym #FF5A3C, subway #2F6BFF, tuner #12B76A, clock #7C5CFF, bikes #0A9BD6.
15. Icon glyphs are vendored from Lucide (ISC), recorded in `THIRD-PARTY.md`. PNGs are rendered from `icons/art.html`.
16. Launch screens are made for the 390x844 @3x iPhones only (12, 13, 14 and their Pro models). Other sizes fall back to the plain system launch.

Steps:
10. Design system (DESIGN.md + base block) applied to index and gym; screenshots light + dark; critique; fix.
11. Base block applied to subway, tuner, clock, bikes; screenshots; critique; fix.
12. Icons, launch screens, test for base-block identity, `sw.js` cache bump.
13. review-adversarial pass on the redesign, fixes, re-verify.
14. Push, check the live Pages URL serves all six pages and works offline after first load.
15. CLAUDE.md updated, final report.
