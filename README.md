# STARLANTERN — Cartographer of the Silent Reach

[![make.fun competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/vickyair1/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/vickyair1/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An entry for the make.fun bounty [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

Pilot the survey ship **SV Lantern** across a seeded galaxy of 46 star systems in the Silent Reach. Every jump burns fuel and days; every scan answers with ore, crystal, hazards and sites; every landing puts a rover on procedurally grown ground. Sell cargo at guild stations, fit five upgrade ladders (engine, scanner, cargo, hull, rover), recover the five **Beacon Shards** sleeping on distant relic worlds, and light the **Far Beacon** at the rim. Every find is written into a discovery log with a planet codex, and encounters between the stars — solar storms, derelicts, distress calls, comets, strange signals — ask questions with a price on each answer.

- **Galaxy chart** — 46 seeded systems, jump routes, engine-range ring, stations, the Far Beacon, route previews priced in fuel and days.
- **System view** — orbiting worlds with rings, moons, bands and craters; a scan pulse that reveals a planet's worth; gas giants to scoop fuel from; sites to work.
- **Surface landings** — drive the rover over craters and hazard pools, collect ore, crystal and relics with the arm, watch the battery, return to the lander.
- **Economy** — credits, fuel, hull and cargo figures always on screen; station market and shipyard upgrades that change the next voyage.
- **Discovery log & codex** — every charted system, scanned world, shard and encounter logged by survey day; scan one world of every kind to complete the codex.
- **Original everything** — canvas art, WebAudio-generated sound, names and fiction composed for this game. No network requests; keyboard and mouse.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder: `node serve.ts`, then http://localhost:8080).

- **G** galaxy chart · **Y** system view · **TAB** discovery log & codex
- Click a neighbouring system, then **J** to jump. Click a planet, then **C** scan, **L** land, **U** scoop a gas giant, **V** work its site
- On the surface: **WASD** drive the rover, **E** collect, return to the lander and **L** lift off
- **T** dock at a guild station · **P** pause · **M** mute · **H** help

Win by seating all five Beacon Shards at the Far Beacon. Lose by breaking the hull or stranding the Lantern with empty tanks and an empty purse.

## Round-2 presentation pass

After the first judging round, the console was re-staged for readability at every size: the Lantern flies larger with a visible jump wake and thrust flame, planets and the Far Beacon read at a glance, the rover and its headlight carry the surface frame, terrain gained contour relief, and the sidebar figures and discovery log set in larger type. Same voyage, same rules — every frame now shows the ship, the worlds, the figures and the finds without squinting.

## Repository layout

- `main.ts` — Node 22 entry point: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit library, unchanged.
- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (galaxy generation, exploration rules, economy, events, surfaces, logbook, renderers, input, audio, screenshot staging).
- `screenshots/` — four real renders of the game (galaxy chart, system scan, surface landing, guild station), staged by the game's own `?shot=` scenes.
- `serve.ts` — a tiny local static server for play-testing.

Run the handover locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see [LICENSE](LICENSE).
