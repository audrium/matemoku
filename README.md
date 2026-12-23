# MateMoku

*Matematika - moku!* A game-based maths practice platform for grades 1-4, following the
Lithuanian general curriculum (see [docs/curriculum.md](docs/curriculum.md)). Lithuanian by default, English available.

- Pick a grade, then a topic (or mixed practice), then a level on the level map.
- 10 correct answers finish a level. 5 hearts; a wrong answer costs one, 3 first-try answers in a row give one back (max 5).
- Moku the fox coaches: after a mistake it shows a step-by-step explanation computed for that exact exercise.
- Points (XP), daily streak and 1-3 stars per level are stored in `localStorage` (no accounts yet).

## 3D adventure

Each grade has a "Nuotykis 3D" mode: Moku runs through Fox Valley (three.js via react-three-fiber).
10 obstacles block the trail; each asks a mixed problem for the grade, getting harder along the way.
Gates, rocks, the bridge and the chest open a question panel; logs and hedges are solved by stepping on the
answer stone. Hearts, hints and points follow the same rules as the 2D game. Stars along the trail give +1 point.

- Controls: arrow keys / WASD, or hold the mouse button and Moku runs towards the cursor.
- Loaded lazily (about 275 kB gzipped) so the 2D game stays light. Needs WebGL 2.
- Scene code lives in `src/adventure/`; `world.ts` is the pure layout (trail, terrain, river, obstacle spots).
- Open with `?debug` (e.g. `/?debug#/g/2/adventure`) to expose `window.__adv` for automated playthroughs.

## Develop

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # generator + session tests
npm run build    # static site in dist/
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: install, test, build, publish `dist/` to GitHub Pages,
served at **https://matemoku.lt**. The site uses hash routing and relative paths, so it also works from
`https://audrium.github.io/matemoku/` and needs no rewrite rules. Run it manually from the Actions tab
("Deploy to GitHub Pages" -> Run workflow).

## Structure

| Path | What |
|---|---|
| `src/game/gen/` | exercise generators per grade, shared hint builders, word problems |
| `src/game/session.ts` | pure game state: hearts, streak bonus, progress, stars |
| `src/game/curriculum.ts` | grade -> topics registry, locale-aware number formatting |
| `src/i18n/lt.ts`, `en.ts` | all texts; `lt.ts` defines the shape, `en.ts` must match |
| `src/storage/store.ts` | progress persistence (swap for an API when auth is added) |
| `src/pages/` | home, grade, level map, play |
| `blender/` | mascot + logo renderer |

## Mascot and logo (Blender)

The fox, its animations and the logo are generated procedurally by `blender/render.py`.

```sh
blender/build-assets.sh          # render everything into public/ (needs blender, ffmpeg, imagemagick)
blender/build-assets.sh wave     # render one pose
blender/preview.sh idle happy    # one frame per pose -> blender/out/sheet-*.png
```

Poses: `idle`, `happy`, `think`, `sad`, `wave`, `cheer` (animated WebP with transparency).
`blender/build-assets.sh glb` exports the real-time fox (`public/models/fox.glb`) with named joints the 3D game animates.
