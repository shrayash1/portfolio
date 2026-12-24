# Shrayash's portfolio + "The Journey"

The owner's portfolio site (web/, Vite 7 + React 19 + TS) and its 3D story game "The Journey" (world.html, three.js 0.160). Owner history and decisions: `PROJECT-MEMORY.md`. Art and asset rules: `.claude/design/cc0-src/ART-DIRECTION.md`. Read those before big changes, not the whole codebase.

## Branches and deploy
Live site = `new_Design-site`, deployed by Cloudflare from `web/`. Three separate work branches, each with its own folder in `.claude/worktrees/`, and each changes only its own files:

| Branch | Folder | Its files |
|---|---|---|
| `website-update` | `website` | everything not listed below (home page, portfolio, `web/src/shared`, `web/public/img`, build settings) |
| `journey-update` | `journey-m1` | `web/src/world/`, `web/world.html`, `web/public/journey/`, `web/scripts/`, `docs/REMASTER.md` |
| `pocket-wilds-update` | `pocket-wilds` | `pocket-wilds/` |

- Check before asking: `git diff --name-only origin/new_Design-site...HEAD` lists only that branch's files. The Journey reads `web/src/shared` and `web/src/portfolio/data.ts`: a change there affects both, so tell the owner first.
- Finished and tested: commit on its branch, show the owner, wait for a yes to that update. Only then merge that branch into `new_Design-site`, run the tests and the build on the merged result, push it, and check the live site. Then merge `origin/new_Design-site` into the other two.
- Never push unapproved or half-done work to `new_Design-site`. Don't touch `main`. Subagents commit only; the main session pushes.

## Commands (run in web/)
- Temp dir quirk: `C:\Users\Lenovo\AppData\Local\Temp` isn't writable for node. Always prefix: `TMPDIR=E:/shrayash-portfolio/.claude/tmp TEMP=E:/shrayash-portfolio/.claude/tmp TMP=E:/shrayash-portfolio/.claude/tmp`.
- `npx tsc -b` · `npx vitest run [path]` · `npm run build`. Bash also prints a harmless "claude-xxxx-cwd: No such file" line with exit 1; ignore it.
- Dev server: preview config "journey" (port 5174) serves this worktree. No URL params; reach a chapter via Start screen → Chapter select. Stale Vite errors: stop the server, delete `web/node_modules/.vite`.
- Asset converters: `node scripts/convert-cc0.mjs <cc0-src> [cars|interior|...]` (Kenney/Quaternius → meshopt GLBs in `public/journey/`), `scripts/convert-jumbo.mjs` (Ch.7 jet), `scripts/convert-cars.mjs` (owner's old cars).

## Where things live (web/src/world/)
- `chapters/chN*.ts`: one chapter = data (`chN.ts`: objectives, interactables, npcs, update/drive hooks) + scene builders (`chN-scene.ts`, `chN-*.ts`). Ch.8 = Maryland sandbox (`ch8-scene/districts/kits/cab/tow/play/sandbox.ts`).
- `engine/`: `game.ts` (loop, api), `kit.ts` (room/desk/chair builders, merged meshes), `kit-nature|kit-village|kit-interior.ts` (CC0 kit loaders/placers, cached, instanced), `vehicle.ts` (arcade car), `fleet/traffic/wanted/police/vision.ts`, `stamina.ts`, `tired.ts`, `retarget.ts` (Mesh2Motion clips → avatars), `minimap.ts`.
- `ui/`: React HUD (`Hud.tsx`, `MiniGame.tsx` + `minigame/*`, `WorldMap.tsx`, `ChapterSelect.tsx`). `story/`: chapters list, memories, album, vlogs.
- Store: `store.ts` UiState; chapter switch resets it in `WorldApp.tsx`.

## Conventions that bite
- NPC `rotationY` 0 faces −z; π/2 faces −x. `chair(x, z)` with ry 0 has its back at +z (sitter faces −z): don't pass π for desks facing −z.
- Layouts use seeded `rnd()`: keep the same number of draws when swapping models, or the whole layout shifts.
- Lite quality (phones) budget: ≤150 draw calls, ≤600k triangles per chapter. Merge per material, instance repeats, distance-cull.
- Young NPCs: male-05/06/10/15, female-08/09; male-32/female-31 only for adults. Suit in offices, hoodie outdoors.
- Mini games run until the player quits. Story beats never blocked by optional activities. Base camp keeps its fog.

## Owner rules (binding)
- Kits first: Kenney + Quaternius models (in `.claude/design/cc0-src/`) for buildings, cars, props, nature, interiors; code-made only when no kit piece fits, and say why.
- Nepal looks Nepali (village kit + some modern concrete houses), never European.
- Original or licensed assets only; no real brands, logos, airline liveries, police insignia; no weapons; non-graphic.
- Keep the game's own UI style. Redesigns: options first, approval, then build.
- Owner's own photos/vlogs only when he supplies them; youtube-nocookie embeds; no family content.

## Working lean (tokens matter)
- Fresh agent per job, Sonnet for implementation; brief = this file + the task.
- Grep, then read only the needed lines. Don't re-read files you just wrote.
- Frames in `.claude/design/looktest/`, one per chapter/feature, small. Reports under 150 words: commits, what changed, kit pieces used, code-made leftovers + why, numbers, known issues.
