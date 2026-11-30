# The Journey, Milestone 2 (Chapters 2–5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Chapters 2–5 playable after Chapter 1, each with its own place, people, objectives, dialogue, inner thoughts and a closing "moment":
- Ch.2: NCIT, Lalitpur
- Ch.3: Neo Digital, Maitidevi
- Ch.4: Danson, Gairidhara
- Ch.5: DarkMatter, Baneshwor

Ch.1 also gets its real school: Galaxy Public School, Gyaneshwor.

**Architecture:**
- Reuse the Milestone 1 engine (`web/src/world/**`) as is. Add four general pieces:
  - an `onInteract` hook so a chapter can react to its own interactables
  - a "moment" overlay (a cinematic card)
  - a camera "sequence" player (rail camera, timed subtitles, optional REC overlay)
  - an interior kit (rooms, desks, monitors, posters)
- Each chapter is a `ChapterScene` in `chapters/chN.ts`, with its scenery in `chapters/chN-scene.ts`, following Ch.1's pattern.

**Tech Stack:** as Milestone 1 (three.js 0.160, React 19, TS, Vite 7, Vitest).

**Spec:** `docs/superpowers/specs/2026-11-27-the-journey-design.md` (story section, chapters 2–5). Milestone 1 plan: `docs/superpowers/plans/2026-11-27-the-journey-milestone-1.md`.

## Global Constraints

- All Milestone 1 Global Constraints still hold: the look, the third-person camera, original or licensed assets only, motion on by default, and Git rules (local branch journey-m1, never push).
- **Eras:**
  - Ch.2–4 use the `college` avatar.
  - Ch.5 uses `me`.
  - The player's avatar must come from `CHAPTERS[id].era`.
- **Places, years and Devanagari:** exactly as in `story/chapters.ts`. Ch.1's `place` becomes "Gyaneshwor, Kathmandu".
- **Ch.1 school:** the sign reads "Galaxy Public School". The gate label and the end-card copy use the same name.
- **Dialogue and thoughts:** use the lines in each task verbatim. Any extra lines are short, first-person, warm and a little funny, in the owner's voice; "dai"/"didi" are fine. No invented family members.
- **Images:** game images come from `web/public/img/` (super-world-saga.jpg, frog-jump.jpg, spell-splatter.jpg, kidsage.jpg, kidsage-colorbook.jpg). Games without an image get a canvas-drawn title poster.
- **Other characters:** Mesh2Motion `base` / `mannequin-female`, tinted per person, until the owner's extra Avaturn avatars arrive. The yeti is the `base` model scaled 1.35 and tinted snow-white, with a light-blue face accent if materials allow.
- **Every chapter ends with:**
  1. a moment card;
  2. the chapter-complete card with "Continue to Chapter N+1" (when that chapter is available), "See the games →" and "Chapter select".
- Chapters 6–7 stay "Coming soon".
- **Performance:** each chapter scene under about 150 draw calls on High; static scenery merged per material, as in Ch.1.

## Review Focus

1. **Jumping between chapters.** Moving 1 → 2 → 5 → select → 3 leaks no canvases, render loops or listeners. Each chapter starts with the right avatar and a fresh objective list. Test: Task 1.
2. **Skipping a sequence or moment.** Esc or tap partway through always lands in a playable state, with the camera returned and controls back. Test: Task 2.
3. **Pausing during a sequence.** The sequence freezes and resumes where it left off. Test: Task 2.
4. **Saved progress from Milestone 1** (`done: [1]`) still works. Chapter select shows Ch.1 Completed and Ch.2–5 available. Test: Task 1.
5. **Interiors and the camera.** In a room, camera collision keeps the camera inside the walls; it never ends up outside looking at a box. Test: Task 3.

---

## File structure (web/src/world/)

| File | Responsibility |
|---|---|
| `story/chapters.ts` | Ch.2–5 `available: true`; Ch.1 place "Gyaneshwor, Kathmandu" |
| `chapters/types.ts` | adds `onInteract?(id, api)`, `era` comes from CHAPTERS |
| `engine/game.ts` | calls `chapter.onInteract`, exposes `ChapterApi` (complete objective, play sequence, show moment, set flags, tint) |
| `engine/sequence.ts` | rail camera sequence player (pure timing logic + three camera driver) |
| `engine/kit.ts` | interior kit: `room`, `desk`, `monitor`, `chair`, `poster`, `shelf`, `plant`, `windowLight` using `put/rbox` buckets |
| `store.ts` | adds `moment`, `subtitle`, `rec`, `cinema` |
| `ui/Moment.tsx`, `ui/Cinema.tsx` | moment card; letterbox + subtitle + ● REC overlay |
| `WorldApp.tsx` | SCENES 1–5, era per chapter, "Continue to Chapter N+1" |
| `chapters/ch1-street.ts`, `ch1.ts` | Galaxy Public School rename |
| `chapters/ch2.ts`, `ch2-scene.ts` | NCIT campus, lab, gate, Simba Falls ride, graduation |
| `chapters/ch3.ts`, `ch3-scene.ts` | Neo Digital office, four stations, the billboard outside at dusk |
| `chapters/ch4.ts`, `ch4-scene.ts` | Danson office, three interns, the poster wall |
| `chapters/ch5.ts`, `ch5-scene.ts` | DarkMatter office, the yeti, three shapes, the colour launch |

---

### Task 1: Chapter flow, eras, Galaxy Public School, interaction hook

**Files:** `story/chapters.ts`, `chapters/types.ts`, `engine/game.ts`, `WorldApp.tsx`, `ui/ChapterSelect.tsx`, `chapters/ch1-street.ts`, `chapters/ch1.ts` (+ tests)

**Interfaces:**
- Produces:
  - `interface ChapterApi { complete(objectiveId: string): void; moment(m: Moment): Promise<void>; sequence(s: SequenceSpec): Promise<void>; thought(text: string): void; dialogue(lines: DialogueLine[]): Promise<void> }`
  - `ChapterScene.onInteract?(id: string, api: ChapterApi): boolean | void` (return true = handled, skips the default dialogue/complete)
  - `type Moment = { title: string; sub?: string; image?: string; kind?: "graduation" | "launch" | "billboard" | "wall" }`
  - `SCENES: Record<number, ChapterScene>` (Task 1 registers 1 only; each chapter task adds its own)
- `moment` and `sequence` may be stubs that resolve immediately until Task 2 fills them. `dialogue()` resolves when the last line is closed.

- [ ] **Step 1: Write failing tests.**
  - `CHAPTERS` 2–5 have `available: true` and 6–7 `false`. Ch.1's place is "Gyaneshwor, Kathmandu".
  - `Game.start` loads `loadPlayer(CHAPTERS[chapter.id-1].era)`.
  - `onInteract` returning true suppresses the default dialogue.
  - `api.complete` marks the objective and fires `onComplete` once when all required objectives are done.
  - `api.dialogue` resolves after the last line.
  - WorldApp's "Continue to Chapter 2" appears when chapter 2 is registered and available. Unit-test the pure `nextChapter(id, SCENES, CHAPTERS)` helper.
  - With progress `{ lastChapter: 1, done: [1] }`, chapter select marks 1 Completed and 2–5 enabled. (Review Focus 4)
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** Rename the Ch.1 sign, gate label and end card to "Galaxy Public School".
- [ ] **Step 4: Run green,** plus tsc and build, then commit.

### Task 2: Moments, sequences, cinema overlay

**Files:** `engine/sequence.ts`, `store.ts`, `ui/Moment.tsx`, `ui/Cinema.tsx`, `engine/game.ts`, `world.css` (+ `sequence.test.ts`)

**Interfaces:**
- Produces:
  - `type SequenceSpec = { points: [number, number, number][]; look: [number, number, number][]; duration: number; rec?: boolean; title?: string; lines?: { at: number; who: string; text: string }[]; onFrame?(t01: number): void }`
  - `sampleSequence(spec, t: number): { pos; look; line: {who, text} | null; t01 }` (pure)
  - `api.sequence(spec)`: freezes player input, drives the camera along a CatmullRom curve through `points` (look target along `look`), shows letterbox bars and timed subtitles (and "● REC" plus the title when `rec`), calls `onFrame`, and resolves at the end or on skip.
  - `api.moment(m)`: shows a full-screen cinematic card (title in Teko, sub in Inter, optional image, a "kind" accent such as confetti caps for graduation or a colour wash for launch) and resolves on "Continue".
- Esc or tap skips a sequence. Pausing freezes a sequence (it uses the game clock).

- [ ] **Step 1: Write failing tests.**
  - `sampleSequence` at t = 0 and t = duration returns the first and last points.
  - The line active at a time is the latest line with `at <= t`.
  - A skipped sequence resolves and restores input (Game test with a stub).
  - A paused game doesn't advance the sequence time. (Review Focus 2 and 3)
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** Use the look-test fonts and colours. The REC dot is red `#ff3b3b`, and the moment card uses the start-screen sunset gradient.
- [ ] **Step 4: Run green,** plus tsc and build, then commit.

### Task 3: Interior kit + Chapter 2 (NCIT, Lalitpur)

**Files:** `engine/kit.ts`, `chapters/ch2.ts`, `chapters/ch2-scene.ts` (+ `ch2.test.ts`, `kit.test.ts` for pure sizing helpers)

**Scene:**
- Afternoon (`time: "morning"`).
- **Campus:** a paved path from spawn to a modern 3-storey college block with glass bands and an "NCIT" sign (canvas), lawn and trees.
- **Lab:** an interior room off the path, entered through an open doorway, with rows of desks, monitors and chairs, and one glowing monitor.
- **The gate:** to one side, with 5 parked motorbikes and 2 friends (tinted mannequins).
- **Simba Falls:** a separate small area far off-map (e.g. x = 400). A winding hill road ends at a waterfall clearing: a cliff, a white falling-water plane with scrolling UVs, rocks and trees. Only the ride sequence's camera sees it.
- **Camera colliders:** the lab walls (Review Focus 5; test that a camera ray from inside the lab hits a wall box).

**Objectives:** `lab` "Build your first game in the lab", `ride` "Meet your friends at the gate", optional `classmate` "Say hi to a classmate".

**Lines (verbatim):**
- Auto thought at spawn: "NCIT. Four years of code, deadlines and too much chiya start here."
- Auto thought at the lab door: "The lab smells like warm computers."
- Lab computer (E):
  - You: "Okay… a square that jumps. That counts as a game, right?"
  - You: "It works. It actually works!"
  - Completes `lab`.
- Classmate (E):
  - Classmate: "Did you sleep at all? Your eyes are the same colour as the error messages."
  - You: "Sleep is a feature for version two."
- Friend at the gate (E, after `lab`):
  - Friend: "Lockdown's finally over! Six of us, Simba Falls, today."
  - Friend: "You're bringing the camera for the vlog, right?"
  - You: "Already charged. Let's go."
  - Then the ride sequence.
- **Ride sequence** (`rec: true`, title "Shrayash's Vlogs · Way to Simba Falls", about 14 s): the camera follows three bikes moving along the hill road (`onFrame` moves the bikes and riders along the same curve). Lines:
  - at 1 s, You: "Hey everyone, welcome back to the channel!"
  - at 5 s, Friend: "Wave for the camera!"
  - at 10 s, You: "Worth every bump on that road."
  - The sequence ends at the falls. Completes `ride`.
- **Moment:** title "Graduation day", sub "B.E. Software Engineering · First Class Honors · NCIT", kind "graduation".
- Thought after the moment: "Five years ago it was a square that jumped. Now it's a degree."
- Then the chapter-complete card.

- [ ] **Steps:** failing ch2 tests (objectives, interactables, the gate gated on `lab`, the sequence spec duration ≥ 12 s with rec true, the lab colliders) → red → implement → green, plus tsc and build, then commit. Register `2: chapter2` in SCENES.

### Task 4: Chapter 3 (Neo Digital, Maitidevi)

**Scene:**
- Golden hour (`time: "golden"`).
- **Office:** a bright open-plan room with big windows, 6 desks with monitors, a whiteboard with level sketches, a test-device table with phones, a server rack corner with blinking LEDs, a lead developer NPC, and a "NEO DIGITAL" sign.
- **Outside:** a door leads out to a short Maitidevi street with a big billboard showing `img/super-world-saga.jpg`.
- `setLamps`: the billboard glows at dusk.

**Objectives:**
- `design` "Sketch the levels", `build` "Build it in Unity", `test` "Test on the phones", `deploy` "Ship it" (any order)
- then `outside` "Step outside" (appears after all four)

**Lines:**
- Auto thought at spawn: "Maitidevi. My first real desk at a real studio."
- Lead dev (E): Lead: "Welcome to Neo Digital. Your desk's by the window. Coffee's wherever you find it."
- Whiteboard (design): You: "Levels on paper first. Always."
- Monitor (build): You: "Unity open, chiya on the left. Let's build."
- Phones table (test):
  - You: "Found a bug. Then three more. Classic."
  - You: "Fixed. Probably."
- Server rack (deploy): You: "Uploading to the Play Store… and… live!"
- Door (outside): starts a sequence (about 8 s). The camera rises from the door to the billboard as the sky shifts to dusk (call `api` → `setTime('dusk')` at the start).
- Thought: "Super World Saga. My game, lit up over Maitidevi."
- **Moment:** title "Shipped", sub "Super World Saga · 2 Player Football · Nimble Noggins · Ludo Super", image `img/super-world-saga.jpg`, kind "billboard".

- [ ] **Steps:** failing tests (5 objectives, outside gated on the other four, dusk on the outside sequence, billboard texture path) → implement → green, plus tsc and build, then commit. Register `3: chapter3`.

### Task 5: Chapter 4 (Danson, Gairidhara)

**Scene:**
- Morning (`time: "morning"`).
- **Office:** a team room with a long table, laptops, bean bags, a kettle corner, and three intern NPCs at desks, each with a small "?" bubble sprite that disappears once helped.
- **Poster wall:** a long wall with 7 empty frames that fill one by one at the end, with posters from images or canvas titles: Arithmetica, Wack-a-Rat, Spell-Splatter (img), Frog Jump (img), Vidhya's Adventure, Rhythm Game, Multi-Brawl.
- **Sign:** "DANSON SOLUTIONS · Gairidhara".

**Objectives:** `intern1`, `intern2`, `intern3` ("Help the interns: 0/3" — the objective text updates with the count), then `wall` "See what the team shipped".

**Lines:**
- Auto thought at spawn: "Gairidhara. My first time leading a team. No pressure."
- Intern 1:
  - Intern: "My frog keeps falling through the floor!"
  - You: "Check the collider, and the physics layer. Gravity's not the bug."
- Intern 2:
  - Intern: "The spelling words come out in the same order every time."
  - You: "Shuffle once at the start. Fisher–Yates. You'll love it."
- Intern 3:
  - Intern: "It runs fine on my PC but lags on the phone."
  - You: "Profile it first. Then batch those draw calls."
- Wall (after all three): a sequence (about 8 s) pans along the wall as each poster fills (`onFrame` reveals the frames in order).
- Thought: "Leading isn't knowing everything. It's helping everyone get unstuck."
- **Moment:** title "Seven games, one team", sub "Arithmetica · Wack-a-Rat · Spell-Splatter · Frog Jump · Vidhya's Adventure · Rhythm Game · Multi-Brawl", kind "wall".

- [ ] **Steps:** failing tests (3 interns plus a gated wall, the counter text, 7 posters with the 2 image paths) → implement → green, plus tsc and build, then commit. Register `4: chapter4`.

### Task 6: Chapter 5 (DarkMatter, Baneshwor)

**Scene:**
- Golden hour.
- **Office:** a modern studio with a large wall screen, desks, plants, a "DARKMATTER PRODUCTION" sign, and a slightly grey and desaturated palette (materials start desaturated).
- **The yeti:** steps out of the big screen when the player first comes near (a short sequence, about 5 s, with the yeti walking forward from the screen).
- **Shapes:** three glowing shape blocks (circle, triangle, square, each a distinct colour) are hidden around the office: under a desk, on a shelf, by the plants.
- **Launch:** saturation and colour return over about 3 s.

**Objectives:** `yeti` "Meet the visitor from the screen", then `shapes` "Find the shapes: 0/3", then `launch` "Launch KidSage Colorbook" (the big screen).

**Lines:**
- Auto thought at spawn: "Baneshwor. New studio, bigger dreams."
- Yeti (after the sequence):
  - Yeti: "Namaste! My village lost all its colours."
  - Yeti: "Can you find my three shapes? They're hiding in your office."
  - You: "A yeti. In the office. Sure, why not."
- Each shape (E): a thought, in order:
  - "A circle, like the sun over the hills."
  - "A triangle, like the mountains back home."
  - "A square, like a page waiting for colour."
- Big screen (launch, after the shapes): a sequence (about 6 s) as colour floods back. `onFrame` lerps material colours from desaturated to full, plus a bloom pulse.
- Yeti: "My village has colours again! Thank you, friend."
- **Moment:** title "KidSage Colorbook launches", sub "Led development · DarkMatter Production · 2024", image `img/kidsage-colorbook.jpg`, kind "launch".
- Thought: "Next stop… somewhere far from home."
- Then the complete card. "Continue" is absent because Ch.6 isn't available.

- [ ] **Steps:** failing tests (gating yeti → shapes → launch, the shape counter, the yeti is `base` with scale 1.35 and a white tint, the launch sequence restores colour at t01 = 1) → implement → green, plus tsc and build, then commit. Register `5: chapter5`.

### Task 7: Integration checks and docs

- [ ] **Step 1: Run** the full tests, tsc and build.
- [ ] **Step 2: Spec.** Mark Milestone 2 done in the spec.
- [ ] **Step 3: Checks.** The manager runs the designer and player checks on the dev server ("journey", port 5174) and routes the fixes.

---

## Addendum (2026-11-28, owner request)

### Task 8: "The break" chapter (IELTS + Api Base Camp), and the chapters renumbered

**Story (owner):** after ChimpVine, a 6-month break. The owner prepared for the IELTS and trekked to Api Mountain Base Camp (Darchula, far-west Nepal), then joined DarkMatter. The climb is a 3D route where he builds his confidence.

**Registry:** insert the new chapter 5 and renumber the rest:
- 5 · "The break" · dv "आत्मविश्वास" · place "Api Base Camp, Darchula" · years "2023–2024" · era `me` · available.
- DarkMatter becomes 6 ("The yeti").
- Take-off becomes 7.
- Now becomes 8.

Rename `chapter5` (DarkMatter) to id 6 and update SCENES. Ch.5's "Next stop…" thought stays with DarkMatter (id 6). The new chapter's complete card offers "Continue to Chapter 6". Saved progress `done: [1, 2]` must still load correctly; that's all that is live.

**Scenes, in one ChapterScene (`chapters/ch-break.ts` + `ch-break-scene.ts`):**
1. **Room (short).** A small home study at night or early morning. A desk with an IELTS prep book, a laptop, a sticky note "Band goal: 7", tea.
   - Interact "Study for the IELTS" → You: "Listening, reading, writing, speaking. One section at a time." → objective `ielts`.
   - Then a short transition: a sequence or moment "Six months off. One big walk." that cuts to the trail.
2. **The trail: a 3D route up a valley toward the Api massif** (a snow giant at the head of the valley; distinct from Machhapuchhre).
   - Stone steps, switchbacks, one rope/suspension bridge over a river, rhododendron forest lower down, scree and a final ridge to base camp (prayer flags, a stone cairn, a couple of tents).
   - Walking is the climb: the player walks the route.
   - The route stays bounded by colliders/terrain, and `groundY` follows the trail height so the player walks up and down slopes.
3. **Confidence.** 5 checkpoints along the route (cairns or flag poles, auto interactables).
   - Each raises a HUD "Confidence" meter: 0 → 20 → 40 → 60 → 80 → 100.
   - Each speaks a thought, in this order, verbatim:
     1. "I don't know if I can do this."
     2. "One more step. Then one more."
     3. "My legs hurt. My head feels clearer than it has in years."
     4. "The bridge shakes. I don't."
     5. "Base camp. I can do hard things. IELTS, a new country… bring it on."
4. **Base camp.**
   - A sunrise sequence (~8 s, hidePlayer where needed) over the Api massif.
   - Moment: title "Api Base Camp", sub "Six months · IELTS · one long walk · Darchula".
   - After that, the player can keep roaming the trail (the owner's rule: play until the player chooses to stop).
   - A "Head back to Kathmandu" interactable at camp completes the chapter.

**Rules:** all Global Constraints, the M2 rulings and the established patterns apply:
- Budget about 150 draw calls; NO_CAST on flat buckets.
- No cones or domes, no haze wash; the trail must not look toy-like (dense instanced forest, rock faces).
- The visit guard; HOLD so a skip never hands back control early.
- Young or adult casting: a couple of porters or trekkers and a teahouse didi are adults (male-32/female-31) or young ones as fits.
- The Auto time of day.

**Tests:**
- Registry order and ids 1–8, and the renumbered DarkMatter.
- The meter goes 0 → 100 in 20s.
- Checkpoints fire once each, in any approach order: the thought order follows the count reached, since the thoughts aren't place-specific.
- The camp objective is gated on all 5.
- Roaming continues after the moment.
- "Head back" completes.
- `groundY` follows the trail.

### Task 9: Sound (sound designer role)

**Goal:** give every chapter sound: ambience, footsteps, UI, cinematic stingers and a light score. It must feel premium and calm, never noisy.

**Assets:** original only (see the memory rule: no ripped game SFX).
- Synthesize everything with the Web Audio API: noise and oscillators, filters, envelopes, convolution from a generated impulse response.
- CC0 files (e.g. Kenney) are allowed only if a sound really can't be synthesized well. Credit them in CREDITS.txt and keep each file under ~100 KB.

**Files:**
- `engine/audio.ts`: the AudioContext, buses (master/music/sfx/ambience), unlock on the first user gesture (iOS), and a pause/hidden ducking hook.
- `engine/sfx.ts`: the synth voices.
- Chapter specs: `ChapterScene.ambience?: AmbienceSpec`.
- Hook points: `game.ts` (footsteps from player speed and surface, interact/talk blip, dialogue line tick, objective complete chime, sequence start whoosh, moment stinger, chapter complete flourish) and the UI (button hover and click).

**Ambience per chapter:**
1. **Kathmandu street:** distant traffic hum, horns far off, a shopkeeper bell, flags flapping, morning birds.
2. **Campus:** birds, wind in the trees. The lab has a computer hum and keyboard clicks. The ride has an engine drone plus wind; the Pokhara scene has lake lapping and a crowd cheer swell.
3. **Office:** HVAC room tone and soft typing. Dusk street: evening traffic and a horn.
4. **Team office:** room tone, a kettle, soft chatter murmur.
5. **Trail:** a river roar near the gorge that fades with distance, wind that grows with altitude, prayer-flag flutter, crunchy footsteps on scree and stone. Base camp: a cold wind and silence, plus a warm swell at sunrise.
6. **DarkMatter:** muffled grey room tone. The launch blooms into a bright chime cascade, and the yeti gets a gentle low "hoo" voice blip.

**Music:** a soft generative pad per chapter in a pentatonic, Nepal-flavoured mode (madal-like soft pulse optional), ducked under dialogue.

**Settings:** the pause menu gets Sound On/Off and a Volume slider. The default is ON, but audio only starts after the first tap or click (browser rule). Remember the setting per session.

**Budget and rules:**
- No new dependencies. Audio code is lazy-loaded with the world entry.
- No sound plays while paused or while the page is hidden.
- The page must never throw if Web Audio is missing.

**Tests:** the bus and unlock logic, ducking on pause/hidden, the per-chapter ambience spec is wired, and footstep cadence follows speed. Audio nodes are mocked in jsdom.

### Task 10: "Watch the real vlog" (the owner's YouTube videos)

**Goal:** a moment card can carry an optional "▶ Watch the real vlog" button. The button opens the owner's own YouTube video in an overlay player. Family videos are excluded.

**Interface:** `Moment.vlog?: { id: string; title: string }`. The overlay is `ui/VlogPlayer.tsx`:
- it embeds `https://www.youtube-nocookie.com/embed/<id>?autoplay=1&rel=0&modestbranding=1&playsinline=1` in an iframe;
- it has a Close button, and Esc closes it;
- the game stays paused while it's open;
- game audio is ducked to silent while it plays, and restored on close;
- it is focus-trapped;
- it shows the thumbnail `https://i.ytimg.com/vi/<id>/hqdefault.jpg` until the iframe loads;
- if YouTube fails to load, it offers a "Open on YouTube" link (`target=_blank rel=noopener`).

The iframe gets `allow="autoplay; encrypted-media; picture-in-picture"`, `allowfullscreen` and `title`.

**Videos (owner-approved; family videos excluded):**

| Chapter | Where | Video | Id |
|---|---|---|---|
| Ch.2 | the Graduation card (after the ride) | "Way To Simba Falls ‖ Vlog 20 ‖ MOTOVLOG" | LQ-QJ7D0bXA |
| Ch.2 | an optional second button, "NCIT Welcome vlog", on the same card, or the gate friend's dialogue | "Welcome Vlog ‖ NCIT" | kP0V7U4ckZY |
| Ch.2 | the Pokhara convocation card | "Cycling in Pokhara ‖ Vlog 18" | Gup68VCRwNI |
| Ch.7 (later) | | "Crossing Continents: Nepal to USA Trip Vlog" | 5RQ5dm7t3mI |
| Ch.8 (later) | | "How Many 'Celebrities' Can You Meet in NYC?" | C8r1ldQQn-Y |

Store the Ch.7 and Ch.8 ids in a `story/vlogs.ts` registry for when those chapters are built.

The card supports several vlog buttons, so `vlog` may be an array. Only the controller-approved ids above may be used.

**Tests:**
- The card renders the button only when `vlog` is set.
- The overlay builds a youtube-nocookie URL from the id.
- Close and Esc restore the game; pause and audio-duck are called.
- No iframe is rendered until the button is clicked (privacy and performance).

**Task 10, part 2: in-game clips (owner: "put clips / play clips")**

`SequenceSpec.clip?: { id: string; start: number; end: number }` shows a picture-in-picture overlay (`ui/ClipPip.tsx`) while the sequence plays:
- **Source:** a muted autoplay youtube-nocookie embed: `?autoplay=1&mute=1&controls=0&start=<s>&end=<e>&playsinline=1&loop=1&playlist=<id>&rel=0`.
- **Framing:** a corner card styled like the REC/vlog overlay, roughly 30% of the width on desktop and 40% on phones.
- **Lifetime:** it is removed when the sequence ends or is skipped, and when the chapter is disposed. It never blocks skip or pause, and pause hides it.

Defaults until the owner gives timestamps:
- RIDE: Simba Falls LQ-QJ7D0bXA, 30–45 s.
- POKHARA: Cycling in Pokhara Gup68VCRwNI, 30–45 s.

Keep the values in `story/vlogs.ts` so they're easy to edit.

**Tests:** the overlay renders only while the sequence is active; the URL includes mute, start and end; it is removed on skip and on dispose.

---

## Milestone 3 (owner request 2026-11-29): Chapter 7 Take-off and Chapter 8 Now

### Task 15: Ch.7 "Take-off": the visa interview quiz plus the goodbyes

**Interview scene.** Interior of the US Embassy, Kathmandu: a queue area, a consular window with glass, the officer (an adult model), the player at the window. It's a generic room: no real seals or logos, only a plain "Consular Section" sign.

**Quiz** (KBC-style; pure logic module `story/visaQuiz.ts` plus a `ui/Quiz.tsx` overlay):
- **Question bank:** 20 F-1 student-visa style questions in `story/visaQuestions.ts`. Each has 4 options (A–D) with exactly one best answer. The best answers reward honest, specific, consistent replies: study plan, why this program and university (WUST), funding, ties to Nepal, plans after graduation. Wrong options are vague, inconsistent or overstated.
- **Disclaimer:** one discreet line on the quiz screen: "A game, not visa advice."
- **Per attempt:** 7 questions with no repeats. Each retry prefers questions not yet seen.
- **Scoring:** +10 for a correct answer and −5 for a wrong one (negative marking). A live score and a ✓/✗ counter are shown.
- **Pass and fail:** approved as soon as 5 are correct; failed as soon as 3 are wrong. On a fail: "Your interview didn't go well. Try again." and a retry with fresh questions.
- **Feel:** a 30 s timer per question (timeout counts as wrong), a dramatic lock-in, then a green or red reveal, the "lock kiya jaye?"-style beat, and the sound designer's stingers.
- **Controls:** keyboard 1–4 / A–D plus Enter; touch-friendly buttons.

**Cutscenes after approval:** a moment card "Visa approved 🎓" (no flag emoji needed), then three short scenes:
1. a goodbye at DarkMatter: colleagues wave, the yeti waves from the big screen;
2. a goodbye at home with family, as generic adult figures with no names or faces invented;
3. Tribhuvan International Airport: boarding, then the plane taking off over the Kathmandu valley at golden hour, with a PiP clip of Crossing Continents (5RQ5dm7t3mI).

Then a card "Kathmandu → USA" with a "Watch the real vlog" button, then the chapter completes. Era: me (suit) in the embassy and office, hoodie at the airport. Ch.7 becomes available.

### Task 16 + 17: Ch.8 "Now · Maryland"

**Opening cutscene (Task 16).**
- Class at Washington University of Science and Technology (WUST): a lecture room, a professor at the board ("Software Design & Management"), the player among classmates.
- Then the player walks out of the WUST building into the street.
- Use a generic university building with a "WUST" sign only.

**Sandbox (Task 17).** Free roam with no ending; the player stops when they choose.
- **The area:** a US suburban downtown with grid streets, crosswalks, traffic lights, sidewalks, trees, parking, a few blocks.
- **Car:** enter and exit a car (E near it). Arcade driving: WASD or the touch joystick, throttle and brake, a camera that follows the car.
- **AI traffic:** cars follow lanes and stop at red lights.
- **Bumping:** collisions jolt both cars with a honk, and nothing breaks.
- **Rules:** run a red light or speed and a "Ticket!" toast appears, with a tickets counter. Obey the rules and a "Good driver" streak builds.
- **Job hunt:** an "Applications sent: n" counter, with 4–6 spots to apply:
  - a tech office ("Now hiring: Game Developer");
  - a café where you open your laptop;
  - a career fair tent;
  - a game studio;
  - a library computer.

  Each gives a short line in the owner's voice. A board says "Open to roles", with a button linking to the portfolio contact (portfolio.html#contact).
- **Vlog:** the NYC vlog (C8r1ldQQn-Y) button on a city billboard or bus-stop ad.
- **Rules from earlier milestones:** markers, sound, budget, visit guards, mobile controls. Respect the draw-call budget with instanced traffic and buildings.

### Task 18: Ch.8 sandbox (destruction, a bigger world, police)

**Owner request (2026-11-29):** "make objects and buildings damageable like a sandbox, make the world bigger, and if you break more rules the police come and arrest you, like GTA". Keep it original: no GTA or Rockstar names, logos, fonts or phrases (no "WASTED" or "BUSTED"). No weapons, and no violence beyond car bumps.

1. **Breakables.** Lamp posts, traffic and speed signs, hydrants (water spray), mailboxes, trash cans, benches, fences, café chairs and parking meters. A car hit above about 4 m/s breaks a prop or knocks it over, with cheap debris pieces and an impulse.
   - Buildings stay standing but take damage: storefront glass shatters, signs drop, awnings tear.
   - Cars take damage: dents shown as a tint or deformation, smoke, then a stall when heavily damaged.
   - Broken things reset after about 60 s once off-screen.
   - Budget: pooled, instanced debris with a cap; the draw-call budget still holds.
2. **A bigger world, about 3× the area.**
   - Areas: the downtown core, a residential grid with houses and lawns, a park with a lake and a jogging path, a highway or arterial loop, a gas station, and a police station.
   - Stream or cull the districts so phones cope.
   - Spread the job spots and cabinets across the districts.
   - The minimap covers the whole world with a zoomed view.
3. **Wanted level, 1–5★.**
   - Heat comes from red lights, speeding, crashes into cars, smashing props, and hitting a police car (big).
   - Show the stars in the HUD.
   - At 2★, police cars with sirens and light bars spawn and pursue: AI that pathfinds along roads, rams and boxes you in. More stars bring more units, and roadblocks at 4★.
   - **Escape:** stay out of police sight for 15–25 s (a search phase, shown as stars blinking on the minimap) and the stars decay.
   - **Arrest:** if a unit stops you, or you're on foot within 2 m of an officer for 2 s, the card "You've been arrested" appears with a fine and a funny line in the owner's voice. Then respawn outside the police station with the stars cleared.
   - Good driving still builds the "Good driver ★" streak.
4. **Sound** via the sound designer's synth: a siren (wail/yelp), a shatter, a metal crunch and water spray.
5. **Tests:**
   - the break threshold and the reset
   - the heat → star mapping and its decay
   - the police spawn rules per star
   - escape and arrest conditions
   - the respawn
   - the debris cap
   - the world bounds and district culling

### Task 19: Ch.8 car simulation (owner: "make car simulation")

Upgrade the arcade car to a sim-lite vehicle model. It must stay fun and phone-friendly. Keep it in a pure, tested module (`engine/vehicle.ts`) with fixed-step integration.

- **Vehicle dynamics:**
  - a bicycle model with front and rear axles and a simple tyre-slip model (a Pacejka-lite or linear-then-saturating lateral force);
  - longitudinal and lateral load transfer;
  - yaw inertia;
  - understeer and oversteer that emerge from the grip balance;
  - a handbrake that locks the rear and lets the car drift.
- **Engine and transmission:**
  - a torque curve with an idle-to-redline RPM range;
  - an automatic 5-speed with shift points and a shift delay;
  - optional manual mode (Q/E to shift);
  - reverse;
  - engine braking.
- **Brakes:** ABS on the foot brake (it modulates near lock); the handbrake has no ABS.
- **Suspension (visual and physical):**
  - spring and damper per wheel, giving body pitch under braking and acceleration, roll in corners and bounce over kerbs and bumps;
  - the wheels visibly turn with steering and spin with speed.
- **Surfaces:** grip multiplier per surface (road 1.0, grass 0.6, gravel 0.7, wet 0.55); reuse `surfaceAt`.
- **HUD:** a speedometer (km/h, with a mph toggle since it's Maryland — default mph), a tachometer, and a gear indicator. Compact on phones.
- **Cameras:** C toggles chase and hood cam; the chase cam lags with speed and widens its FOV at high speed.
- **Sound:** engine pitch and volume from RPM and load, with a gear-shift blip and tyre screech above a slip threshold, all through the existing audio buses.
- **Damage:** Task 18's car damage affects handling (alignment pull, reduced top speed).
- **Per-model parameters:** mass, power and grip differ between car-1, car-2, the Cybertruck and police cars.
- **Tests:**
  - 0–60 mph in a plausible time;
  - braking distance;
  - the steady-state cornering limit;
  - handbrake induces rear slip;
  - the gearbox up- and downshifts;
  - the surface grip effect;
  - suspension settles;
  - determinism at a fixed step.
