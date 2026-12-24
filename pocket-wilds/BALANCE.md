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

## 2. After: the same test on the finished version

Casual player on Medium, 128 full runs (16 pets, 8 seeds).

| Category | Before | After | Reason |
|---|---|---|---|
| **Fire** | 53 % survived, 1692 defeats, 648 damage/s | 92 %, 1659, 443 | Kept the best burst, crits and burning; can now recover between fights. Still the thinnest skin, and Water still beats it |
| **Water** | 96 %, 3127, 1683 | 94 %, 1638, 495 | The endless Tidal Wave and the endless freeze are gone; its everyday moves got more reach, so it controls crowds instead of deleting them |
| **Grass** | 100 %, 2821, 1317 | 97 %, 1629, 467 | Seeds heal at most 2 % of max HP a second, however many are planted. Safest over time, slowest against bosses |
| **Rock/Ground** | 89 %, 3084, 1616, lost 2 HP a minute | 92 %, 1640, 469, lost 11 | It can no longer hold a target still 83 % of the time (now 14 % in the same bench). Most HP and armor, slowest feet |
| Best type against worst, damage per second | 2.6 times | 1.1 times | |
| Best pet against worst, damage per second | 6 times | 1.4 times | |
| Weakest pet | Blazemane, 2 of 6 runs | Blazemane, 6 of 8 | |
| Share of damage from the ultimate | 31–72 % | 10–18 % | Defeats made by an ultimate barely charge the next one |

Defeats fell because fewer, smarter monsters appear.

### Test matrix: full ten minutes survived

| Type | Easy, casual | Medium, casual | Medium, skilled | Hard, casual | Hard, skilled |
|---|---|---|---|---|---|
| Fire | 100 % | 92 % | 100 % | 32 % | 57 % |
| Water | 100 % | 94 % | 100 % | 34 % | 50 % |
| Grass | 100 % | 97 % | 100 % | 28 % | 62 % |
| Rock/Ground | 100 % | 92 % | 100 % | 42 % | 79 % |

Runs per type: Easy 6–10, Medium casual 24–40, Medium skilled 6–10, Hard casual 24–40, Hard skilled 24–44. Easy and Medium skilled were measured just before the last two small changes (the catch-up rule, and one point less armor for Ground). **Ground is still the best choice for a skilled player on Hard.**

### Boss fights

216 fights with six pets at levels 12, 24 and 36: 215 won, none stuck.

| Type | Before, level 12 / 24 | After, level 12 / 24 / 36 | HP a boss costs you, before → after |
|---|---|---|---|
| Fire | 38–59 s / 27–46 s | 36 / 33 / 31 s | about 0 % → 0–18 % |
| Water | 38–52 s / 27–43 s | 34 / 30 / 33 s | about 0 % → 11–20 % |
| Grass | 74–87 s / 45–53 s | 47 / 45 / 49 s | about 0 % → 19–28 % |
| Rock/Ground | 29–38 s / 22–23 s | 41 / 39 / 41 s | about 0 % → 12–20 % |

Before, the ranges are the pets of that type; after, the median of the type. Bramblegore's pods now wither after 10 s. Until that was fixed, a Grass pet from level 24 could not finish it at all.

### Arenas, casual player, wins out of 3

| Pet | Medium: Verdant, Ember, Frost, Stone, Chaos | Hard |
|---|---|---|
| Embkit | 3, 3, 1, 3, 3 | 2, 1, 0, 3, 2 |
| Ripplet | 3, 3, 3, 3, 3 | 3, 3, 3, 3, 3 |
| Sproutle | 3, 3, 3, 3, 3 | 1, 2, 3, 3, 2 |
| Pebblion | 3, 3, 3, 3, 3 | 3, 3, 3, 3, 2 |

Fire in the Frost Arena is the hardest matchup in the game. Across three Fire pets on Medium a casual player won 10 of 18, two of them in skilled hands won 10 of 10. The setup screen warns about it ("Tough for Embkit").

### Daily challenge

Five minutes at Hard strength with one boss. One pet of each type, four runs each per rule: every rule can be won by every type, 50–100 % of the time. At Medium strength, which I tried first, a careless player always won.

## 3. How stopping monsters works now

Freeze, daze and mist all pass through one function, `hold()`:
- a normal monster is immune for 2.5 s after it wakes up, an elite for 5 s, a boss for 12 s;
- each repeat within 14 s lasts shorter (75 %, 65 %, 60 % of the one before);
- a boss is held for about a third of the normal time and is only slowed a little.

## 4. Difficulty

Everything that differs between Easy, Medium and Hard is one row in `BAL.diff`: health, damage, speed, how many monsters and how fast, elites, healing, experience, coins, recruiting, boss health, boss attack speed, warning time, and how well packs work together (`smart`).

`help` is the catch-up rule. If your level is below `growth.pace`, monsters grow tougher and appear more slowly until you catch up: 30 % of the gap on Medium, 75 % on Easy, nothing on Hard. Without it a pet that fell behind was buried under the monster limit and stayed at a low level for the rest of the run.

## 5. Coins

| Medium | Coins banked |
|---|---|
| Surviving ten minutes | 140 in the middle, 72–238 for most (what you spend on chests is gone) |
| Winning an arena again | about 90, up to 135 with five wins in a row, plus any coin purses you pick |
| First arena win / first time past wave 5 | 75 more / 40 more, once per arena |
| Daily challenge | 60, once a day |

### What coins buy

The Store opens from the title menu, the shop panel and the pause menu. Balls and help items are kept until used.

| Pet ball | Price | Chance to hold a common, uncommon, rare, legendary pet | Average coins for one catch |
|---|---|---|---|
| Pet Ball | 50 | 80 %, 60 %, 40 %, 20 % | 61, 77, 103, 148 |
| Comet Ball | 90 | 90 %, 75 %, 55 %, 35 % | 99, 116, 149, 202 |
| Fire, Water, Grass or Ground Ball, on its own type | 110 | 95 %, 90 %, 80 %, 60 % | 116, 121, 134, 170 |
| Crown Ball | 600 | always, at once | 600 |

A type ball works like a Pet Ball on other types. Every ball that breaks open makes the next try at that pet hold 10 % better. Before, catching was free and never failed.

Things that are only for show, so a big bank always has something to buy without making anyone stronger:

| For show | Price | All together |
|---|---|---|
| A colour for one pet, all its forms (5 to 7 colours each) | 120, Violet 150, Snow and Midnight 200 | 15,130 for all 16 pets |
| Camp items on the title screen (10) | 40 to 240, the golden statue 400 | 1,570 |
| Trails (7 for sale) | 120 to 250 | 1,440 |

One Medium win (about 140 coins) buys a colour or most camp items. Prices are in `BAL.coats` and `BAL.camp`.

Help items cost 15–60. You may use three in a run, two on Hard and in the daily challenge, so a big bank can't buy a win: with two healing or shield items in every run a careless player survived 14 of 40 Hard runs, against 12 of 40 without. Three upgrades before a run help far more (24 of 40), which is why those cost 2.5 times as much on Hard.

On Hard a survival win banks about 410 and a repeat arena win about 185. Before this correction a repeat arena win paid 181 on Medium in under five minutes, which made survival pointless. Upgrades before a run cost 20–60 each on Easy, Medium and in the daily challenge, and 2.5 times that on Hard, so a big bank can't buy three for every Hard run; all paid trails together 1,440. The 22 achievements pay 1,810 in total, once.

## 6. Speed

Same fight, 100 monsters at minute 8.

| | Before | After |
|---|---|---|
| Phone-sized screen, processor slowed 4 times | 27 frames a second | 56.6 (the test browser's limit) |
| Work per frame there | 29 ms | 6.5 ms |
| Work per frame on a PC | 5.8 ms | 1.8 ms |
| Draw calls | 565–715 | 36–39 |
| Triangles | 324,000 | 92,000 |
| Leftovers after 25 restarts | not measured | none |

Measured in Chrome on a PC, not on a real phone.

## 7. Known limits

- A test player is not a person. It shows what is possible and what is unfair, not what is fun.
- Easy is very safe: every run was survived. Skilled players win Medium almost every time, so Hard is their real mode.
- On Hard a casual player finishes about one run in three.
- Not tried on a real phone, in Safari or Firefox, or for hours at a time.
