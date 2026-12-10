# Shrayash Pradhan · Portfolio

Personal site of Shrayash Pradhan, game developer: a portfolio and **The Journey**, a 3D story game about his life, playable in the browser (desktop and phone).

The site lives in `web/` (Vite 7 + React 19 + TypeScript; the game uses three.js 0.160). The HTML pages in the repo root and `assets/` are the older static site, kept because the new site still links to Pocket Wilds (`pocket-wilds/`).

| Page (in `web/`) | What it is |
| --- | --- |
| `index.html` | Home: pick the portfolio, the game or Pocket Wilds |
| `portfolio.html` | Portfolio: 3D avatar, experience, games, art gallery, tech stack, contact |
| `world.html` | The Journey: eight chapters, from school days in Kathmandu to a driving sandbox in Maryland |

## Run locally

Needs Node 20.19 or newer (`web/.nvmrc` pins 22).

```bash
cd web
npm ci
npm run dev        # http://localhost:5173
```

Other commands, all from `web/`:

```bash
npm test           # vitest (unit and UI tests)
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build into web/dist
npm run preview    # serve the production build
```

## Deploy

Cloudflare Pages builds `web/` from the `new_Design-site` branch (`npm run build`, output `web/dist`). The build copies `pocket-wilds/` from the repo root next to the new pages.

## The Journey

- Chapters, scenes and the engine are under `web/src/world/` (`chapters/`, `engine/`, `ui/`, `story/`).
- Models are compressed GLBs in `web/public/journey/`; credits and licences are in `web/public/journey/CREDITS.txt`. The GLBs are committed, so you do not need the source packs to run the game. `web/scripts/` holds the converters (Kenney and Quaternius CC0 kits, Mesh2Motion clips), which need those packs locally.
- Owner photos and vlogs shown in the game are in `web/public/img/journey/`.

## Assets (older static pages)

- `assets/manuel.glb`, `assets/manuel.jpg`: 3D avatar and texture (RenderPeople "Manuel", converted from FBX)
- `assets/manuel-data.js`: the same avatar packed as a script, used only when a page is opened straight from disk (`file://`)
- `assets/manuel-sprites.webp`, `assets/kid-sprites.webp`: pre-rendered frames for browsers without WebGL
- `assets/art/`: artwork from [@shr_vector_arts](https://www.instagram.com/shr_vector_arts/)
