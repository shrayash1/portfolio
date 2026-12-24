# Pocket Wilds: balance report

All numbers come from a test player that plays whole ten-minute runs in a real browser from fixed seeds. "Casual" reacts late and moves loosely, "pro" dodges well. How to repeat it: `tools/README.md`. Every value the game uses is in `js/balance.js`.

## 1. Baseline, measured before any change

192 full runs (16 pets, 6 seeds, two skill levels), 384 boss fights at levels 12 and 24, and a bench for every move.

| Casual player | Survived | Kills | Damage per second | HP lost per minute | Share from the ultimate |
|---|---|---|---|---|---|
| Fire | 53 % | 1692 | 648 | 26 | 31–37 % |
| Water | 96 % | 3127 | 1683 | 15.5 | 62–72 % |
| Grass | 100 % | 2821 | 1317 | 24 | 34–44 % |
| Rock/Ground | 89 % | 3084 | 1616 | 2 | 60–62 % |

| Skilled player | Survived | Kills | Damage per second | HP lost per minute |
|---|---|---|---|---|
| Fire | 77 % | 2260 | 855 | 5.5 |
| Water | 100 % | 3144 | 1881 | 4.5 |
| Grass | 100 % | 2261 | 1127 | 3.5 |
| Rock/Ground | 100 % | 2909 | 1475 | 0.5 |

**Strongest:** Puplash (2428 damage per second, level 49 by the end), Pebblion (2015), Boulderback (never lost a single HP in a casual run).
**Weakest:** Blazemane (2 of 6 casual runs survived) and Kindlit (559 damage per second in skilled hands).

### Why
1. **Ultimates paid for themselves.** Kills made by an ultimate refilled the ultimate. Water's and Ground's cover the most ground, so they looped. That, more than any freeze, made Water too strong.
2. **No limit on stopping monsters.** Freeze, daze and mist could be renewed before they ended. Ground kept a target still 83 % of the time and a crowd 38 % of the time; Puplash and Tidehorn could do the same with ice. Bosses had no resistance.
3. **The Water starter never froze anything,** although the help said so. Only two Water recruits chilled, so the "freeze 80 monsters" challenge could not be done with a starter. The same was true for poison and daze.
4. **Fire had the best single-target damage and no safety,** while its attacks were weak against three of four types: its average multiplier was 0.88 against 1.25 for Water and Grass and 1.38 for Ground.
5. **Every pet evolved the same way** (+30 HP, ×1.2 damage, ×1.05 speed), so types drifted together instead of apart.
6. **Every monster only walked at you, and all four bosses shared one set of attacks,** so running in a circle beat all of them: bosses were won with no HP lost in nearly every fight.
