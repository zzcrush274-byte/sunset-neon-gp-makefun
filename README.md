# Sunset Neon GP — Aurora Ridge

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/zzcrush274-byte/sunset-neon-gp-makefun/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/zzcrush274-byte/sunset-neon-gp-makefun/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original 3-lap circuit racer that plays offline in a desktop
browser from static files. Six cars on the Aurora Ridge circuit — a long
start straight, a fast kink, a hairpin, S-bends and a sweeping last corner
— with checkpoints that make every lap count, nitro, drifting, off-track
slowdown, AI rivals, a live timing tower and a sunset-neon look.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. No build step, no
network requests, no external assets — all sound is synthesised with
WebAudio.

## Controls

- **↑ / W** accelerate, **↓ / S** brake / reverse
- **← → / A D** steer
- **Space** drift, **Shift** nitro
- **P** pause, **R** restart, **M** mute, **Enter / click** start
- On-screen touch buttons appear on touch devices.

## How laps work

Three laps. Four checkpoints (start line + 25% / 50% / 75% of the lap)
must be passed in order before the finish line counts — cutting across
the grass never completes a lap. Position is live, by unwrapped distance
covered. Best lap is kept in the browser between visits.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
