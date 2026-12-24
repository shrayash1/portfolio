# Test tools

None of this is loaded by the game. The tools open it in a clean, hidden Chrome window, so your own save is never touched.

Serve this folder on port 5175 (`python -m http.server 5175`), then run from `tools/`. Results are written next to the scripts; don't commit them.

| Command | What it does |
|---|---|
| `node run.mjs 9361 qa out` | Health check: old saves, every pet, final form, arena wave, daily rule and boss, 25 restarts, keys, screens, payout |
| `node run.mjs 9361 play out` | The same as a person would: real drawing, keys, an arena win and staying on, catching a normal and a legendary pet. `MOBILE=1 W=844 H=390` checks touch; `OLD=<address of an older version>` moves over a save made there |
| `node run.mjs 9361 shots out` | Pictures of the title, Store, Wild Dex, a catch and the pause screen |
| `node run.mjs 9361 legend out` | How long a legendary takes to weaken |
| `node run.mjs 9361 perf out` | Frame cost of a fight with 100 monsters. `THROTTLE=4 W=844 H=390` imitates a slow phone |
| `bash batch.sh TAG 1-6 "{casual:1,diff:'hard'}" [pets]` | A test player plays whole runs in four browsers and prints a table per pet and per type |
| `bash arena.sh TAG 1-4 ",casual:1" fire,water,grass,pebblion` | The same in all five arenas |
| `PIDS=fire,water OUT=duel.json node run.mjs 9361 duel out` | Boss fights at levels 12 and 24 |

`casual:1` makes the test player react late and aim badly; without it, it dodges well. Change numbers in `../js/balance.js`, then compare.
