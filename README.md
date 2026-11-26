# Falcon Ridge — Alpine Ring Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/yangyunkun318/best-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/yangyunkun318/best-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A 3D chase-view flight game for the $500 make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057).
Take off from a mountain runway, thread twelve glowing rings down an alpine
valley, watch your fuel, and put the jet down on the far runway.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — no network, no build step:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

- **↑ / ↓** pitch, **← / →** bank and turn
- **Shift** throttle up, **Ctrl** throttle down, **Space** airbrake
- **Mouse:** hold the left button and steer toward the pointer
- **Enter** take off, **P** pause, **R** restart

Score: +100 per ring, distance points, +500 for a clean landing, and a
fuel bonus for what is left in the tanks. Hit the mountainside and the run
ends. Bonus rings (green) are worth the same but sit on the harder line.

## What is in the repo

- `game/` — the whole game, plain static files: `index.html` plus
  `src/config.js` (tuning), `src/random.js` (seeded noise),
  `src/world.js` (valley, runways, rings, clouds, trees),
  `src/input.js` (keyboard and mouse), `src/render.js` (3D projection,
  terrain, jet, HUD) and `src/main.js` (loop, flight model, scoring).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game's own code.

## Hand-in check (local)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
