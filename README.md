# SALAR LINE — 14 dawn contracts, 10 high-desert strips, 4 airframes, 20 refits, 28 feats, 3 weather systems

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/wompkun/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/wompkun/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

You are the dawn-contract pilot of the high desert. Below you: a giant white salt
flat, a red canyon, a pink flamingo lagoon, green river terraces, a mesa
observatory at 16,100 ft, turquoise lithium pools, adobe villages and a salt
railway. Your cargo is serum on ice, a telescope mirror, sealed exam papers,
alpaca feed, a wedding dress in a cedar box — and someone is always waiting.

## The game

- **14 named dawn contracts** (delivery / airdrop / photo survey / rescue), each
  with cargo, a person waiting, a weather system and a payout. Season
  progression, locked contracts, stars per contract.
- **10 named strips** with elevation, length, surface and signature crosswind —
  from Salar Grande's 2,400 m salt crust to Glaciar Survey's 750 m of ice gravel.
- **4 airframes** with different cruise, stall, climb, turn, fuel burn, rough-
  field tolerance and oxygen ceiling: Mula-6, Cernícalo K-2, Cóndor C-9,
  Albatros Glider.
- **20 turnaround refits** bought with pesos (tundra tyres, oxygen, stormscope,
  vortex generators, cargo parachutes…) and **28 feats**.
- **3 weather systems that act on the aeroplane**: thermal columns with real
  lift, dust fronts (visibility, turbulence, a divert-or-push decision) and
  katabatic evening wind that veers and strengthens on the clock.
- **Real flight systems**: pitch/bank/throttle/flaps/gear/brakes, stall, engine
  heat, fuel burn with a pre-sortie **fuel & weight planner** (distance, burn,
  30-minute reserve, overweight warning), hypoxia vignette at altitude, 6-part
  damage that changes handling, bird strikes over the lagoon, **S–D graded
  landings** (sink, speed, centreline, heading, crosswind bonus), a flight-
  recorder trace and season log in the debrief, and an **Endless Dawn** mode.
- **Chase view and cockpit view** (toggle `C`): seven live gauges — airspeed,
  attitude, altitude, VSI, RPM, fuel, engine heat — plus compass strip, HUD
  altitude/speed/heading, chart/minimap, wind and damage readouts.
- Procedural WebAudio (engine, wind, ring chime, stall horn), localStorage
  career save, deterministic seed via `?seed=`, screenshot states `?shot=1..4`.
  No network requests, no external libraries: everything is in `game/`.

## Controls

| Input | Action |
|---|---|
| ↑ / ↓ or W / S | Pitch (pull = climb, push = descend) |
| ← / → or A / D | Bank and turn |
| Mouse drag | Steer (click menus and buttons) |
| SHIFT / CTRL | Throttle up / down |
| F | Flaps |
| G | Landing gear |
| SPACE | Brakes (on ground) |
| C | Chase / cockpit view |
| V / B | Divert / push through a dust front |
| P / Esc | Pause |
| M | Mute |

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.
It plays fully offline.

## Tests & screenshots

```sh
node --test tests/flight.test.mjs   # 11 logic tests: stall, thermals, planner, grading, damage…
node tools/shots.mjs   # re-render screenshots/ (1280×720 JPEG) from ?shot=1..4
MAKEFUN_OUTPUT_DIR=out node main.ts   # build the make.fun dossier locally
```

## Layout

- `game/index.html` + `game/src/*.js` — the game (ES modules: config, rng,
  state, physics, world, input, audio, render, ui, main)
- `main.ts`, `vendor/makefun-game.ts` — make.fun hand-in (vendor unchanged)
- `screenshots/`, `shots.json` — judged screenshots and how to reproduce them
- `tests/`, `tools/` — Node tests and the screenshot renderer

MIT licensed. Original idea, art, names and sounds.
