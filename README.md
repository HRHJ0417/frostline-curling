[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/HRHJ0417/frostline-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/HRHJ0417/frostline-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Frostline — Championship Curling

A complete, original top-down curling game for the desktop browser.
You skip **Crimson** against an AI skip playing **Gold**: call the line,
throw with weight, sweep the stone home, and protect the hammer.

No build step, no dependencies, no network requests, no external assets —
the ice, stones, brush trail and every sound are generated in code.

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

Any static file server pointed at `game/` works just as well.
Requires Node 22+ only for the local server; the game itself is plain
HTML, CSS and ES modules.

## How to play

- **Aim** — move the mouse (or arrow keys) to call the line. The dotted
  path previews the stone's curl at the current weight.
- **Curl** — `A` / `D` (or the Curl buttons) choose which way the stone
  bends. Stones curl more as they slow down, so draws bend late.
- **Throw** — hold the mouse button or `Space`: the weight meter fills
  through the Guard, Draw, Takeout and Peel zones. Release to deliver.
- **Sweep** — hold `Space` (or the mouse) while the stone slides.
  Sweeping warms the ice: the stone runs farther and holds a straighter
  line, leaving a brush trail that fades as the ice cools — but your
  sweepers tire, and sweeping only counts between the hog line and the
  tee line. Past the tee, sweeping stops.
- **Pause / help / mute / restart** — `P`, `H`, `M`, `R`. `Enter` confirms.

## The rules, as played

- Eight stones per team per end; match length 4, 6 or 8 ends
  (extra end if tied). Three AI difficulties: Club, Pro, World.
- Only the team with the stone closest to the button scores, one point
  for each stone inside the opponent's best.
- **Hammer**: the team that did not score throws last next end.
  A blank end leaves the hammer where it was.
- Stones must fully cross the **hog line** (unless they strike a stone
  already in play); a stone fully past the **back line**, or touching a
  side line, comes off.
- **Sweeping rights**: brooms work in front of the stone, only while it
  travels between hog line and tee line, and only until the sweepers
  are spent. The AI's sweepers obey exactly the same gate.
- **Free guard zone (five-rock rule)**: during the first five stones of
  an end, an opponent guard between hog line and house cannot be
  removed — knock one out and it is restored while your stone comes
  off. From the sixth stone on, guards may be peeled freely.
- Counting stones wear gold rings live during the end, and the side
  panel always shows who is counting, whose stone it is and the skip's
  call. Ice speed varies slightly each end.

## The AI skip

The AI reads the house and tries candidate draws (button, front
four-foot, behind the tee, either side), centre and corner guards,
freezes against your stones, and takeouts with hit-and-roll angles —
every candidate simulated through **exactly the same physics** the live
game uses (friction, late curl, collisions, hog/back-line rulings, and
the five-rock rule: it never calls a peel the rule would undo). Each
simulated result is scored on counting stones, proximity to the button,
buried stones behind the tee and guard cover, weighted by who holds
the hammer; the best position wins.

All three difficulties share that candidate library and evaluation.
What changes is execution: how far the delivered stone strays from the
call, and how much noise creeps into which candidate gets picked.

| Difficulty | Aim error | Weight error | Choice noise | Character |
| --- | --- | --- | --- | --- |
| Club | ±0.63° | ±2.8% | high | Loose aim, loose calls — learn the ice |
| Pro | ±0.29° | ±1.4% | medium | Tidy execution, occasional loose call |
| World | ±0.14° | ±0.7% | low | Near-perfect weight, ruthless calls |

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell and canvas |
| `game/styles.css` | Stage scaling |
| `game/src/config.js` | Sheet geometry, teams, physics tuning, buttons |
| `game/src/physics.js` | Friction, curl, sweeping, collisions, shot simulation |
| `game/src/rules.js` | Scoring, hammer, hog/back lines, free guard zone |
| `game/src/ai.js` | Position evaluation and AI shot selection |
| `game/src/render.js` | Ice, house, stones, brush trail, scoreboard, overlays |
| `game/src/shots.js` | Deterministic showcase scenes (`?shot=cover` etc.) |
| `game/src/audio.js` | Synthesised rumble, broom, clack and chime |
| `game/src/main.js` | Turn state machine and keyboard/mouse input |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | make.fun dossier library (kit copy, unchanged) |
| `screenshots/` | Real renders of the game (first by name is the cover) |

Showcase scenes: open `game/index.html?shot=cover` (also `aim`,
`takeout`, `score`) to see frozen mid-match positions; click to play.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/game/`, `out/screenshots/` and `out/dossier.json`.

## License

MIT — see `LICENSE`.
