# curling_game

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/syw226/curling_game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/syw226/curling_game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Frostline — Championship Curling.** Ember Foxes vs Glacier Owls over six
ends on one broadcast sheet: aim the broom, charge guard / draw / hit-and-roll
/ take-out weight, pick your curl, then sweep the stone home — sweeping
carries it farther and holds it straighter. Full rules in play: hammer and
last-stone advantage, free-guard zone, hog line, blank ends, extra end on a
tie. Play the AI skip (Club / National / World — it simulates candidate
shots with the real physics and picks the best) or share the sheet with a
second player. Synthesised ice, granite and brush audio; no downloads, no
network requests, keyboard and mouse.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html` in
desktop Chrome. The make.fun hand-in is `main.ts` (Node 22.18+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
