# Sunset Neon GP — dossier notes

Game: **Sunset Neon GP**, original top-down circuit racer on the fictional
**Aurora Ridge** circuit. No borrowed names, art, music or levels.

## What it is

- 3 laps, 6 cars (player #07 "Comet" + 5 AI rivals: Vesper, Halo, Ember,
  Lumen, Nova), grid start, 3-2-1-GO countdown.
- Track: closed loop — long start straight, fast right kink, hairpin,
  S-bends, downhill chicane, sweeping last corner. Recognisable from one
  screenshot: neon-pink rim, red/white kerbs, checkered start/finish line
  with START painted on the asphalt, grandstands, trees, sand run-off.
- HUD (drawn on the canvas, so it is in every screenshot): LAP x/3,
  position P x/6, race time, best lap, speed in km/h, nitro bar, minimap
  with all six cars, off-track warning.

## Controls

- ↑/W accelerate · ↓/S brake / reverse · ←→/A D steer
- Space drift · Shift nitro · P pause · R restart · M mute
- Enter / click to start; on-screen touch buttons on touch devices.
- Mouse: click to start / resume; touch buttons steer and accelerate.

## How laps are counted

Four checkpoints in order (start line, then 25% / 50% / 75% of the lap)
must be passed before the finish line counts. Cutting across the grass
never completes a lap. Position is live, by unwrapped distance covered
since the green light. Best lap is kept in localStorage between visits.

## Feel / systems

- Speed-sensitive steering, drift (Space) with skid marks + tyre smoke,
  off-track slowdown + dust, wall scrape with sparks and a speed cost,
  car-to-car contact, nitro boost with flame and a refill bar.
- AI rivals follow the racing line, brake for corners, overtake instead
  of queuing, and rubber-band slightly so the field stays close.
- Sound is 100% synthesised WebAudio (engine hum follows speed, skid
  hiss, countdown beeps, finish jingle). No audio files, no network.
- Camera follows the player, zooms out slightly at speed, shakes on
  wall contact.

## Files (one job each)

- `game/index.html` — page + canvas
- `game/src/config.js` — tuning, track points, field, palette
- `game/src/track.js` — Catmull-Rom centreline, projection, checkpoints
- `game/src/physics.js` — car movement, walls, collisions
- `game/src/ai.js` — rival drivers + screenshot autopilot steering
- `game/src/world.js` — race state: grid, laps, timing, positions
- `game/src/render.js` — canvas painting, HUD, minimap, screens
- `game/src/input.js` — keyboard / mouse / touch
- `game/src/audio.js` — synthesised WebAudio sound
- `game/src/shots.js` — staged screenshot scenes (real sim, fixed seed)
- `game/src/main.js` — boot + fixed-step loop
- `main.ts` — hand-in program: copies game/ + screenshots/ to /output,
  writes dossier.json with vendor/makefun-game.ts (unchanged)
- `shots.json` — 4 shots: start / play / race / finish

## Screenshots

All four are real renders of the game's own code in headless Chromium
(`?shot=start|play|race|finish&seed=1`, waited for `window.__shotReady`):

1. `1-start.jpg` — grid + title over the track
2. `2-play.jpg` — mid-race, lap 1, speed + lap visible
3. `3-race.jpg` — lap 2/3, close field
4. `4-finish.jpg` — results table after 3 laps

## Play-test

- Node simulation (no browser): autopilot completes 3 laps in ~32 s,
  lap times ~10–12 s, all six cars finish, positions live. Player
  (#07 Comet) wins on pace: 31.85 s, field within 0.32 s (2nd 31.94).
- Live browser test (headless Chrome 158, Playwright): Enter starts the
  countdown, ArrowUp drives, steering, pause (P) and restart (R)
  verified, no console errors, no network requests except localhost.
  Scripted blind steering runs the player off track, proving the
  off-track slowdown + smoke work.
- `main.ts` run twice produces byte-identical `/output` (deterministic).
- Kit check (`makefun check`, 2026-12-03 01:51 UTC): 4 passed —
  competition_open, snapshot (24 files, 406,462 bytes), license_osi
  (MIT), entrypoint (main.ts, node22). 1 failed — transcripts_present
  (no bundle yet: the top-level agent bundles sessions at submit time).
  5 items are checked at submission only: repo_public, repo_owner,
  repo_created_after_open, commit_in_repo, duplicate_snapshot.
- Local HEAD: see `git log` (24 files; game, screenshots, main.ts, vendor unchanged since the check run).
  Kit + raw API dumps are kept outside the repo at
  `~/workspace/makefun/racing-game-support/`.
