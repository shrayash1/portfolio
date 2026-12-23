# The Journey: cinematic remaster

The one list of what is planned, built and tested. A line is only ticked when it is in the game **and** has been played or
photographed and passes the tests. Story, dialogue meaning, chapter order and ending stay as they are.

Status marks: `[ ]` not started · `[~]` built, not fully tested · `[x]` built and tested

## 1. Audit (22 Dec 2026)

Engine: three.js 0.160 in the browser (WebGL2), React HUD, Vite. Phones run "Lite" (150 draw calls, 600k triangles, no post effects).

What was weak, with the evidence:

| Finding | Where |
|---|---|
| Almost every cutscene hides the main character (`hidePlayer`) | ch-break, 2, 4, 6, 7, 8 |
| A cutscene is one slow camera glide: no cuts, no change of lens, no focus | `engine/sequence.ts` |
| Chapter 1 has no cutscene in the engine at all | `ch1.ts` |
| Conversations use the walking camera; people stand still | every chapter |
| No face in the game moves. His original avatar files hold the full set of facial shapes; the old converter deleted them | `journey/*.glb` |
| The other people are about 750 points each, one texture, no facial shapes | `journey/npcs` |
| Eleven acting clips in all; no greeting, nod, listening, turning, sitting down | `journey/clips` |
| The films before each chapter are flat drawings that show none of the 3D world | `ui/film` |
| No recorded voices: dialogue is text, so "lip sync" can only follow the text's timing | all |

Not in this story, so not added: deaths, betrayals, combat drama, family scenes.

## 2. The film language

- He is on screen. The camera belongs to him: at his height, near him, and it only leaves him to show what he is looking at.
- Lenses: wide (about 24 mm) for a place, normal (35–50 mm) for people, long (85 mm) for a face or a memory.
- Move only for a reason: he moves, he realises something, or the place opens up. Otherwise hold still with a little breath.
- Cut on a look: he looks, then we see it.
- Focus carries attention in close shots. Handheld only on the bike, the trail and the police stop.
- Silence before the line that matters. Music comes in after it, not under it.
- Each chapter has its own light: 1 gold morning · 2 clear day · 3 blue dusk · 4 warm office · 5 thin mountain air · 6 grey to colour · 7 night airport to dawn · 8 autumn, then a lit night.

## 3. Shared work (every chapter needs it)

- [x] Shot lists: cuts, lenses, easing, focus, handheld; wider framing on portrait phones; old scenes keep working
- [x] Depth of field in cutscenes and conversations (not on Lite); black bars removed
- [x] His face (all three avatars): blinks, eye movement, eight moods, a mouth that follows the text
- [x] Directed conversations: pair, over the shoulder, close, chosen by who is speaking (looked at in chapters 1 to 6 and at chapter 8's five applications; 7 has its own scenes)
- [x] Actors: him on screen in every cutscene (measured in all of them), able to walk, stop, look and turn on cue
- [x] A scene's last frame no longer shows the packed-up set or lifts the fade early (all chapters)
- [x] Relaxed, open hands for everyone (all chapters)
- [x] Breathing and small weight shifts for everyone who stands still
- [x] Listeners look at the speaker and nod (measured in the tea-shop talk: face to face, one nod of 8 to 9 degrees in a line)
- [x] Better people: eight new ones (Microsoft Rocketbox, MIT), 6,700 to 8,400 triangles near and 1,700 far, with faces that speak, blink and look; warm skin, dark hair; clothes can be re-coloured, so two people from one model differ. Seen in every chapter, at phone quality too: at most 88 draw calls and 435k triangles in those views
- [x] More acting: listening, a wave from the young and a namaste from the elders at a first meeting (he returns it), namaste to his parents at the airport doors (the namaste is made in code: the free clip kneels)
- [x] A person's walk and run for him and everyone (engine/stride.ts): the heel lands first, the sole stays put, the knee nearly straightens (10° to 58° in a walk), the toes push off, the legs never cross; the arms swing round the body, not behind it. His foot keeps to the ground speed within 3 % walking, 6 % running. He walks at 2 m/s (was 2.6) and runs at 5.4 (was 7): at the old speeds legs could only race or glide
- [x] The backpack fitted to each of his bodies: the straps lie on the cloth and bend with it (they were one fixed shape for all)
- [x] His skin, hair and clothes were half metal in the file (the plastic look); now skin, hair and cloth
- [x] Sprint lasts 20 s (was 6) · every bicycle on chapter 1's street can be ridden · the keys are written on the buttons, on a tablet too once a key is pressed
- [ ] Acting still missing: turning on the spot and sitting down as movements (they cut to the seated pose)
- [~] Sound for the cutscenes: his own footsteps, cloth, paper, pen, doors, the stamp, wind, room echo, and one tune written for the game that enters where each scene asks for it (`engine/score.ts`). Cues, timing and levels are measured; nobody has listened to it yet: needs the owner's ears

### Menus and the skip rule
- [x] start, chapter select, loading, pause, settings, end card, memories archive: one look, from the owner's three pictures (looked at in 1920x1080, 1366x768, 1280x720, 820x1180, 768x1024, 390x844 and 844x390)
- [x] a cutscene can be skipped once it was watched to its end and its chapter is finished; before that Esc and the pause button pause it (played on desktop and phone)
- [x] no square flash when a button is tapped
- [x] the moment card (the world stays behind it), the visa interview and Chapter 8's big map (roofs, the lake, a repaired legend) in the same finish

## 4. Chapter by chapter

### 1 · School days (Gyaneshwor, Kathmandu)
- Story: a school morning. The tea-shop owner teases him, he reaches the school gate. Feeling: small boy, big warm street.
- Now: the game simply starts; the gate ends it with a card.
- New opening: prayer flags against the sun, crane down the street → a low shot along the bricks as his shoes step in → his face looking up the road → over his shoulder, and you are playing.
- New ending: the bell; he stops at the gate and looks back at the street; a long silhouette walking in.
- Light and sound: low gold sun, dust, temple bell, shutters, a kettle.
- [x] opening · [x] tea-shop conversation · [x] gate ending · [x] tested (photos on a wide screen and an upright phone, tests); sound pass `[~]`

### 2 · Engineer in training (NCIT)
- Story: his first game in the lab, the ride to Simba Falls, graduation in Pokhara, the class trip.
- Now: four camera glides past an empty road and views; he is hidden in all of them.
- New: the screen's light on his face as the square jumps → the ride from beside the bike, wind and handheld → graduation as a slow walk into the group photo → the trip as four short memories, each with him in it.
- [x] opening · [x] lab · [x] ride · [x] Pokhara · [x] four trip stops · [x] tested (played through in the browser from the opening to the end card, with the mini game's win stood in for; photos; tests; phone quality 24–70 draw calls and at most 568k triangles in its scenes)
- [~] sound pass · [x] checks on tablet and landscape phone

### 3 · First studio (Neo Digital)
- Story: his first shipped work goes up on a billboard.
- Now: the camera floats up to the billboard; he is absent.
- New: he steps out at dusk, tired, phone in hand → he stops; close on his face as light changes on it → what he sees → small figure under the big sign, people walking past not knowing.
- [x] opening (new) · [x] billboard, now "the sign goes on" · [x] talk with the lead · [x] tested (played start to end in the browser, watched and skipped; tests; phone quality at most 56 draw calls and 513k triangles)
- [x] street at dusk: lit rooms and studio, light on the pavement, a door that opens, people and a motorbike
- [x] on an upright phone the last wide shot holds him and the sign · [~] sound pass

### 4 · Team lead (ChimpVine)
- Story: he helps three interns; the wall of posters fills.
- New: he walks the wall with the interns behind him, posters filling as he passes → he turns, sees them looking → holds.
- [x] opening (new: he comes in through the door on his first day) · [x] wall · [x] intern conversations (each has its own shots; the bug is live on the screen and starts working as he answers) · [x] tested (played start to end in the browser, watched and skipped; tests; phone quality at most 49 draw calls and 382k triangles)
- [~] sound pass

### 5 · The break (Api Base Camp)
- Story: six months, one test, one big decision; the walk to base camp; sunrise.
- New: hands and papers on the desk by window light → the door → at camp: black ridge, his breath, first light on his face before we see the mountain, then the mountain. Base camp keeps its fog.
- [x] getting ready (the desk by lamplight, his face, the door, the valley) · [x] sunrise (night and stars, his breath, the light coming down Api, then reaching him) · [x] tested (played start to end in the browser, watched and skipped; tests; phone quality at most 53 draw calls and 477k triangles)
- [x] his breath in the cold is in the scenes only: in play it was behind his head and white on snow, so nobody could see it, and it is gone again · [~] sound pass

### 6 · The yeti (DarkMatter)
- Story: a yeti steps out of the screen; he finds the shapes; the game launches and colour returns.
- New: grey room, he is alone with the monitor's glow → a hand of light on the glass → the yeti ducks under the frame; he steps back → at the launch, colour starts from his face outwards.
- [x] opening (his desk late in the day, his face in the monitor's light, the grey village at the end of the room) · [x] the yeti himself (real hair, a sculpted face that blinks, talks and looks at you) · [x] arrival (a shape walking up inside the painting, rings in the glass, the hand, the snow, two faces) · [x] the talk · [x] launch (shapes into the screen, a dark beat, colour spreading from him across the room, the hand on his shoulder) · [x] tested (played start to end in the browser, watched and skipped; tests; phone quality at most 42 draw calls and 180k triangles)
- [~] sound pass

### 7 · Take-off
- Story: the visa interview, goodbyes, the airport, the flight, dawn in America.
- Now: the interview has one over-the-shoulder camera; the flight is seven glides.
- New: interview in three sizes that close in as the questions go on; the pause before "approved" is the scene → goodbyes seen from the taxi → his face in the plane window, city lights sliding across it → dawn on the same face.
- [x] opening (the waiting row from behind the glass, the board, token 27) · [x] interview (each question a closer shot, a silence, the stamp) · [x] goodbyes (the studio waving, home and its gate, out of the back of the taxi, the doors at the airport) · [x] flight (the runway, prayer flags, the range with cloud in its valleys, a cabin with real passengers, the sea by moonlight, city lights over his face) · [x] touchdown (dawn on the same face) · [x] tested (played start to end in the browser, watched and skipped, and its opening from a fresh start; tests; phone quality at most 45 draw calls and 448k triangles)
- Code-made because no kit has it: the plane's cabin, suitcases, trolleys, papers and stamp, the taxi's rear window, clouds, sea and mountains.
- [~] sound pass

### 8 · Now (Maryland)
- Story: class, then a town to figure out: jobs, a car, a life.
- [x] detailed city: cars, shopfronts, houses, street furniture, hills
- [x] moving day: sunset, lit night, morning, noon
- [x] Opening: the hall and its maples in the wind, the lecture (five shots; a rebuilt seminar room with sash windows, real sun through them, the Observer pattern on the board, his first game's square jumping across his notebook), the walk-out under the clock to the kerb and the car
- [x] The evening after the fifth application: out along a new jetty as the sun goes, the town lighting up in the lake, then the card; play goes on from that evening
- [x] Police stop: over the officer's shoulder, then his face, on foot and at the wheel · getting into the car: two short shots
- [~] sound pass · [x] checks on tablet and landscape phone
- [x] leftovers: police light bar height · solid price-board post · switched-off arcade cabinets have a colour · Lite counts by day and night (≤107 draws, under 600k triangles) · frame timing at two spots and through sunset (median 17.6 ms, worst 28 ms, no hitch)

## 5. Also still open
- [x] Menu, chapter select and loading screens with his pictures
- [x] Phewa lake reflection (chapter 2): the lake is a real mirror now (`engine/mirror.ts`, shared with chapter 8), Machhapuchhre has its split top, and the forests in Pokhara, at the falls and round Batasia are the kit's own trees, photographed once and put up as cards (`forest()` in `engine/nature.ts`)
- [x] Maryland's hills are an autumn forest now (the same tree cards), and the classroom's sunbeams no longer burn out on phones
- [x] Simba Falls: the cliff had been built inside out and never showed; now rock, planted ledges and trees on the rim
- [x] Final pass on all five screen sizes (1920×1080, 1366×768, tablet, phone upright, phone sideways): the start of play in every chapter; on a phone held both ways also an open conversation (chapters 1 and 8), driving, the visa quiz and all seven arcade games (their Quit was off the screen sideways; fixed). Nothing overlaps or leaves the screen; scenes and menus were looked at earlier
- [x] Save, skip, pause and replay: every cutscene leaves the game the same watched or skipped (chapter 4's wall and chapter 8's evening now keep their light after a skip); in every chapter a new opening can't be skipped but pauses, is remembered once watched, and finishing the chapter is saved over a reload
- [x] The built site itself, not only the test server: all eight chapters start, every file loads (6 to 15 MB of game files a chapter, the people 1 to 2.3 MB of it)
- [x] Speed on standard quality, on this laptop's built-in graphics, playing in chapter 8: 18.3 ms a frame at 1280×720 (with the new people; 17.6 before), 19.8 ms at 1920×1080 (middle value). Strictly measured at 1920×1080, everything drawn and waited for: play 27 to 33 ms, Pokhara 31 to 40, the evening lake 27 to 42, of which the mirror is 5 to 7 and the trees 1 to 3
- [x] If frames stay slow, standard quality softens the picture a step at a time (to 70 %), and takes a step back if it did not help (`engine/pace.ts`; tried in the browser with pixels slow, and with something else slow)
- [x] Phone quality in the lake scenes, the mirror's second look at the world counted: at most 106 draw calls and 563k triangles. Counted, not timed on a real phone
- [x] Chapter 8: each application has its own shot, turned to the street with the shop behind him (it showed his back); speed signs no longer glow at night; hedges and the green trees calmer; the houses' model is no longer loaded there for nothing
- [x] Chapter 8's moon has a real face: seas, craters, rays and a shaded edge (`engine/moon.ts`)
- [x] The real vlog in the corner shows the same moment as the scene (start times picked by eye in `story/vlogs.ts`); graduation day has no video, so his own photo is there; no captions, no black box while it loads
- [x] Riders lean in and close their hands round the grips, palms down, elbows bent (2 to 3 cm from the bar all through the ride; `engine/bikes.test.ts`), and stand on the pegs, the stand is folded away; the friend waves beside his head; Pokhara's chairs have legs; graduation caps are fitted to each head, his included; Kanchenjunga is a broad range, not two needles
- [x] Chapter 1: the street dog sits, watches you and wags (`engine/dog.ts`; its pack has no sitting clip, so the pose is code-made); go near and you can kneel and pet it. No trees in the street any more, by the owner's wish; the potted plants stay
- [x] The website's five pictures of the game are from the current game
- [x] Near trees no longer have a jagged dark edge on high quality (the shadow pass drew leaf cards as solid squares)
- [x] Fewer draw calls at the start of play, before → after. Chapter 1: phone 108 → 83, standard 182 → 140, high 340 → 215 (on high the processor's share of a frame 9.1 → 6.2 ms; the whole frame about 2 ms less, measured once). Other chapters: standard 5 to 7 fewer, high 23 to 50 fewer, phone the same (chapter 8 draws the same on high as on standard, without the soft-shading pass, so 7 fewer on both). How: shadows drawn once a frame, not twice; the four bicycles instanced; plain colours and flag lines in one mesh; nothing inside a head casts a shadow; an officer's cap is one piece; the lake mirror no longer reflects a second time for the soft shading (lake scenes on high 33 to 57 fewer)
- [ ] Small things left in chapter 8: cars reflect a fixed sky, not the street; some kit lorries are over the phone triangle aim (the chapter as a whole is under its limit)
- [~] There are eight people for the whole game, so faces come back in other chapters, in other clothes where they are someone else
