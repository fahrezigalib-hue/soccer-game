[![Make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/fahrezigalib-hue/soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/fahrezigalib-hue/soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Pocket Derby Soccer

A complete, playable 5-a-side browser soccer game, built for the
[make.fun "Make the best soccer game" bounty](https://make.fun/c/best-soccer-game-20261207-1600).
Crimson Comets vs Azure Arrows, 2:00 on the clock, one winner.

Static files only — no build step, no network requests. Open `game/index.html`
from any static server and play.

## How to play

- **Move:** WASD or arrow keys (the glowing ring marks your active player;
  control auto-switches to the Comet nearest the ball)
- **Shoot:** Space, or click anywhere on the pitch to shoot toward it
- **Pass:** X or K — a weighted pass to the teammate best placed in your aim
- **Sprint:** hold Shift (drains stamina; the ring under a tired player shows it)
- **Pause:** P — **Restart:** R — **Start / rematch:** Enter or click

The CPU runs the Azure Arrows: it presses, passes, dribbles and shoots, and
its keeper tracks the ball along the line. A goal freezes play for a
celebration — confetti, a GOAL! banner and a crowd cheer — then the conceding
team kicks off. At 0:00 the full-time screen shows the result and offers a
rematch.

## What is inside

- A marked pitch (stripes, halfway line, centre circle, penalty boxes,
  corner arcs), two goals with nets, two 5-player teams with readable kits
- Ball physics with friction, dribbling, wall bounces and goal detection;
  hard shots lift off the grass
- Passing, pressing, shooting and stamina that reward shaping a move
  instead of chasing the ball
- Scoreboard with both scores and a running match clock; the match can end
- WebAudio sound effects, synthesized at runtime (kick, whistle, goal cheer)
- Deterministic screenshot scenes: `?shot=start&seed=1`,
  `?shot=action&seed=2`, `?shot=goal&seed=3`, plus `?demo=1` autoplay

## Layout

- `game/index.html` — the page; `game/src/` — one file per job
  (`config`, `random`, `input`, `audio`, `physics`, `ai`, `world`,
  `render`, `shots`, `main`)
- `screenshots/` — three screenshots taken of the running game
- `main.ts` — the make.fun hand-in program (copies `game/` +
  `screenshots/` to `/output`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
