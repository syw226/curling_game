# curling_game

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/syw226/curling_game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/syw226/curling_game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Frostline — Championship Curling.** Six ends, eight stones a side, hammer
throws last: aim the broom, charge guard / draw / hit-and-roll / take-out
weight, pick your curl, then sweep the stone home — sweeping carries it
farther and holds it straighter. Full rules in play: free-guard zone, hog
line, blank ends, extra end on a tie.

**Four ways to play**

- **🏆 Frostline Cup** — eight-team single-elimination tournament. Beat
  Pinecrest, survive the semifinal, lift the trophy in the final. Every
  opposing rink has a named skip with a temperament — aggressive skips hunt
  the take-out, patient skips build behind guards — and the bracket fills
  in around you.
- **🧩 Puzzle Ends** — six staged positions (Thread the Needle, Double
  Trouble, Frozen Solid, The Promote, Hit and Hide, Final Rock Steal),
  one or two stones in hand, three stars on offer per puzzle.
- **Vs the Owls** — Club / National / World AI that simulates candidate
  shots with the real physics and picks the best.
- **Two players, one sheet** — hotseat Ember Foxes vs Glacier Owls.

Three ice themes dress the arena — Championship Ice, Aurora Night and
Neon Showdown — with broadcast callouts for doubles, hit-and-rolls and
championship points, a crowd that roars, and synthesised ice, granite and
brush audio. No downloads, no network requests, keyboard and mouse.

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
