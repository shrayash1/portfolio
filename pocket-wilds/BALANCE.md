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

## 2. After: the same test on the new version

384 full runs across three difficulties and two skill levels, 128 boss fights, and about 500 arena runs while tuning. The last two small changes (bosses resist a little less, Gloomhog's burrow hits harder) came after the survival tables and were checked on their own.

| Category | Before | After | Reason |
|---|---|---|---|
| **Fire** | 53 % survived, 1692 defeats, 648 damage/s | 90 %, 1658, 443 | Kept the best burst, crits and burning; can now recover between fights. Still the thinnest armor, and Water still beats it |
| **Water** | 96 %, 3127, 1683 | 91 %, 1608, 492 | The endless Tidal Wave and the endless freeze are gone; its everyday moves got more reach, so it controls crowds instead of deleting them |
| **Grass** | 100 %, 2821, 1317 | 91 %, 1633, 459 | Seeds heal at most 2 % of max HP a second, however many are planted. Best at large crowds, slowest against bosses |
| **Rock/Ground** | 89 %, 3084, 1616, lost 2 HP a minute | 75 %, 1515, 442, lost 16.5 | It no longer holds a target still 83 % of the time (now 14 % in the same bench). Most HP and armor, slowest feet |
| Best type against worst, damage per second | 2.6 times | 1.1 times | |
| Share of damage from the ultimate | 31–72 % | 10–17 % | Defeats made by an ultimate barely charge the next one |
| Boss fight at level 12 | 29–87 s | 36–50 s | Every type has a way to hurt a boss; no boss cuts a move below 80 % |
| Boss fight at level 24 | 21–53 s | 30–61 s | Late bosses have the health to show all their phases |
| HP a boss costs you | 0 % in nearly every fight | 7–44 % | Four different bosses with warnings, phases and weak moments |

(Casual player on Medium. Defeats also fell because fewer, smarter monsters appear.)

### Test matrix: full ten minutes survived

| Type | Easy, casual | Medium, casual | Medium, skilled | Hard, casual | Hard, skilled |
|---|---|---|---|---|---|
| Fire | 100 % | 90 % | 93 % | 28 % | 60 % |
| Water | 100 % | 91 % | 100 % | 34 % | 58 % |
| Grass | 100 % | 91 % | 100 % | 34 % | 42 % |
| Rock/Ground | 100 % | 75 % | 100 % | 46 % | 56 % |

Runs per pet: 2 on Easy, 8 on Medium and Hard casual, 3 skilled. The skilled columns are therefore rough.

### Arenas, casual player, wins out of 3

| Pet | Medium: Verdant, Ember, Frost, Stone, Chaos | Hard |
|---|---|---|
| Embkit | 3, 3, 2 of 6, 3, 3 | 2, 1, 0, 3, 2 |
| Ripplet | 3, 3, 3, 3, 3 | 3, 3, 3, 3, 3 |
| Sproutle | 3, 3, 3, 3, 3 | 1, 2, 3, 3, 2 |
| Pebblion | 3, 3, 3, 3, 3 | 3, 3, 2, 3, 2 |

Fire in the Frost Arena is the hardest matchup in the game: across three Fire pets a casual player won 10 of 18, a skilled one 10 of 10. The setup screen says so ("Tough for Embkit").

## 3. How stopping monsters works now

Freeze, daze and mist all pass through one function, `hold()`:
- a normal monster is immune for 2.5 s after it wakes up, an elite for 5 s, a boss for 12 s;
- each repeat within 14 s lasts shorter (75 %, 65 %, 60 % of the one before);
- a boss is held for about a third of the normal time and is only slowed a little.

## 4. Difficulty

Everything that differs between Easy, Medium and Hard is one row in `BAL.diff`: health, damage, speed, how many monsters and how fast, elites, healing, experience, coins, recruiting, boss health, boss attack speed, warning time, and how well packs work together (`smart`).

## 5. Speed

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

## 6. Known limits

- A test player is not a person. It never uses Gloomhog's burrow when "casual", and it does not enjoy or dislike anything.
- Easy is very safe: every run was survived.
- Skilled players win Medium almost every time, so Hard is their real mode.
