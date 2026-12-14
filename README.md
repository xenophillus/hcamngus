# Healthcare Crew

A cooperative, Among Us-style healthcare careers review game for high school
Medical Investigations students. There are no impostors: every student is a
crewmate who completes career missions researched on the
[Healthcare Career Explorer](https://healthcare-career-explorer.vercel.app/),
and the teacher triggers sabotages the crew repairs together.

Private, noncommercial classroom use. Artwork and audio © Innersloth LLC, used
through the unofficial
[among-us-browser-game](https://github.com/Infinity-DJ-Gaming/among-us-browser-game)
fan project. Not affiliated with Innersloth.

## Run it

```sh
npm install
npm run dev      # downloads upstream assets, then starts Vite
npm run build    # downloads upstream assets, then builds to dist/
```

Node 22 or newer.

## Layout

| Path | What it is |
| --- | --- |
| `index.html`, `src/main.js`, `src/styles.css` | The game: Skeld map, movement, missions, HUD, sabotages |
| `public/art/skeld-nav.json` | Walkable navigation grid (181 × 99 cells of 32 px) |
| `public/native-lab/` | Original Task Practice Lab (`index.html`, `lab.js`) and Sabotage Practice Lab (`sabotage.html`, `sabotage.js`) |
| `public/task-assets/` | Task asset library page |
| `scripts/upstream-assets.json` | Every upstream file used, pinned to one commit, with size and git blob SHA-1 |
| `scripts/fetch-assets.mjs` | Downloads and verifies those files, slices the map, extracts crew idle frames |

Upstream files are never committed; `.gitignore` lists every destination.
`fetch-assets.mjs` caches downloads in `node_modules/.cache/upstream-assets`.

## History

Up to v0.16 the game was built by a chain of build-time scripts that patched a
small original `src.js` with string replacements. v0.17 ran that chain once,
kept the result as the source (the minified bundle was byte-identical), and
replaced the chain with one verified asset manifest.

## Deploying

Vercel project `healthcare-crew-review`. Create preview deployments only;
production is promoted after the teacher approves a preview.
