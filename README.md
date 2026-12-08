# soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sanqiy/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sanqiy/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Pier Pressure — Seaside Derby: a complete 5-a-side soccer game that runs in a desktop browser from static files, with no network requests. North Pier Pelicans vs South Quay Kestrels on a striped seaside pitch under the floodlights: two goals, two teams of five, a ball with real physics, a scoreboard and a 90-minute clock, and a match that ends at full time.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` directly.

## How to play

- **Move:** WASD or arrow keys — you control the Pelican nearest the ball (white ring + arrow). Shift sprints.
- **Shoot:** Space, toward the opposing goal. Or click near the ball to shoot at the clicked spot.
- **Pass:** J passes to the best teammate ahead of the play.
- **Mouse:** click the pitch and your player runs there.
- **P** pause · **M** mute · **R** restart · **Enter** kick off.

A match lasts 3 real minutes (90 match minutes), with half time at 45:00 — teams swap ends for the second half. Goals pause for a celebration, then the conceding team kicks off. The full-time screen names the winner and offers a rematch. Sounds are synthesised in the browser; nothing is downloaded.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` (Node 22, standard library only).
- `game/` — the playable game as static files: `index.html`, `style.css`, and `src/` (config, state, physics, AI, input, audio, rendering, the game loop, and the `?shot=` screenshot scenes).
- `screenshots/` — four real renders of the game's own code: title, mid-match, goal celebration, full time.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
- `serve.ts` — a tiny static server for local play.

## Screenshots

1. `1-start.jpg` — the title screen over the teams in formation.
2. `2-play.jpg` — mid-match: Pelicans pressing, ball in play, clock running.
3. `3-goal.jpg` — GOAL! banner over the celebration.
4. `4-end.jpg` — the full-time screen.

---

<sub>Entered on [make.fun](https://make.fun/?ref=sanqi&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
