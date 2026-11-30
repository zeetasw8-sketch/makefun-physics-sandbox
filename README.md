# Tumbleworks — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zeetasw8-sketch/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zeetasw8-sketch/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) (best-physics-sandbox-game-20261129-0300).

Build it. Knock it down. Build it taller.

## How to play

Open `game/index.html` in a desktop browser (or serve the `game/`
folder with any static server). No network request, no build step.

- **Pick a tool** from the toolbar: Wood Box, Metal Box, Ball, Plank,
  Wheel, TNT, Wrecking Ball, Drag/Move, Erase.
- **Click the scene** to spawn the selected part. It falls with gravity,
  stacks, rolls and tumbles.
- **Drag tool** moves parts you already placed.
- **Double-click TNT** to detonate it and send nearby parts flying.
- **Wrecking Ball** swings from a chain — click "Collapse!" to swing it
  through your tower.
- **Demo Tower** rebuilds the starter scene: a wooden tower, a plank
  bridge and a little car.
- **Gravity** can be switched off to freeze everything mid-air.
- The green **goal line** marks the height to beat; the HUD tracks parts,
  tallest height, collapses and score.

## What is in the repo

- `game/index.html` — the page: canvas, toolbar, HUD.
- `game/src/physics.js` — a tiny 2D rigid-body engine written for this
  entry: circles and rectangles, gravity, SAT collision, impulse and
  friction. No dependencies.
- `game/src/game.js` — the game: toolbar, mouse tools, demo scene,
  wrecking ball, TNT, HUD and the render loop.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun
  library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `screenshots/` — 3 real renders of the game's own code in a browser.

## License

MIT. See LICENSE.
