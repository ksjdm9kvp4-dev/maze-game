# Lantern Deep

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ksjdm9kvp4-dev/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ksjdm9kvp4-dev/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Five procedural mazes down, one lantern, and oil is time. You are the
lantern-bearer: walk each generated maze, ink your map as you explore, and
reach the glowing exit gate before your lantern burns dry. Dead ends and
wrong turns cost oil; flasks refill it, gems score, and on the deeper
levels the gate stays locked until you find its brass keys. A pulse of
light reveals a ring of the map — for a price.

## How to play

- **WASD / arrow keys** — walk (smooth movement, wall sliding)
- **Shift** — hurry (faster, but the lantern burns twice the oil)
- **Space / E** — pulse: reveals nearby corridors on the map, costs oil
- **Click a corridor** — the bearer pathfinds and walks there
- **P / Esc** — pause · **M** — sound on/off · **Enter** — confirm

Every run is timed and counted: the sidebar shows the clock, your step
count, gems, keys, oil and score beside a map that fills in as you
explore. Five levels grow from a 13×9 hedge maze to the 25×15 Sunken
Heart, with more loops, a shrinking lantern and two-key gates. Results
screens rate each run with stars against par time.

## Run it

Static files, no build step, no network requests. Serve the `game/`
folder with any static server and open `index.html`:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Add `?seed=N` for a fixed set of mazes. `main.ts` (Node 22, standard
library only) is the make.fun entry point: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

## Source layout

- `game/src/maze-gen.js` — recursive-backtracker maze generation, loops,
  exit/key/gem/flask placement, BFS pathfinding
- `game/src/fog-map.js` — exploration tracking and the filling-in map
- `game/src/player.js` — movement, wall collision, click-to-walk
- `game/src/render.js` — maze, fog, lantern light, gate, bearer
- `game/src/hud.js` — sidebar counters and all screens
- `game/src/levels.js` — the five depths and their colour themes
- `game/src/audio.js` — WebAudio synth sound effects (no audio files)
- `game/src/rng.js` — seeded randomness
- `game/src/main.js` — game state, input, frame loop

MIT licensed — see `LICENSE`.
