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
| `content/explorer-snapshot.json` | Pinned copy of the Career Explorer data the game uses (pathway map, pay and preparation summaries, profile sections) |
| `content/curation.mjs` | Which careers and facts the missions use, and the education-level key |
| `src/content/career-bank.json` | Generated career bank: every fact with the exact Explorer wording behind it |
| `src/content/missions.js` | Mission engine: crew code → 8 personal missions; ship- and art-independent |
| `src/content/games.js` | Which mini game plays each mission template, and the games' names |
| `src/content/render.js` | The mini games: original HTML/CSS/SVG art, real-time input, no answer buttons |

Upstream files are never committed; `.gitignore` lists every destination.
`fetch-assets.mjs` caches downloads in `node_modules/.cache/upstream-assets`.

## History

Up to v0.16 the game was built by a chain of build-time scripts that patched a
small original `src.js` with string replacements. v0.17 ran that chain once,
kept the result as the source (the minified bundle was byte-identical), and
replaced the chain with one verified asset manifest.

## Mini games

Every mission is a mini game. The student finishes it by doing something
physical (pulling a handle, holding a button, catching, grabbing, shooting,
dragging); the career fact from the Explorer decides the right move. All art is
original; nothing is copied from another game.

| Template | Mini game | What the student does |
| --- | --- | --- |
| payEntry | Crack the pay vault | Roll three number wheels to the pay in thousands, pull the handle |
| growthEntry | Set the growth throttle | Push a throttle lever to the growth percent, hold Ignite |
| eduCode | Set the pressure valves | Turn each career's valve to its education level, hold Open |
| payOrder | Clear the asteroid field | Shoot drifting career asteroids, lowest pay first |
| payOrder (swipe) | Scan crew badges | Slide each badge through a scanner at the right speed, lowest pay first |
| growthOrder | Grab sample capsules | Time the claw over a moving conveyor, lowest growth first |
| eduOrder | Stack the cargo | Drag crates onto stairs, least education on the bottom step |
| pathwaySwitches | Catch supply drops | Steer a cargo hold under falling canisters of one pathway, seal it |
| pathwaySort | Sort supply packages | Open the right pathway chute as each package rides past |
| pathwayRoute | Launch the shuttles | Drag a course from each shuttle to its pathway wing, launch |
| dutyCables | Connect IV lines | Drag each career's line to the port with its quoted duty |

A wrong result resets the game with a 3-second lockout. Every game also works
with a keyboard.

## Career content

All mission content comes from the
[Healthcare Career Explorer](https://healthcare-career-explorer.vercel.app/).
Nothing is typed into the game by hand: a mission asks for a fact the student
has to look up on a profile (pay benchmark, Preparation summary, projected
growth, a quoted duty, or the pathway).

- **Crew code.** Each browser gets a 6-character crew code, shown under the
  task counter. The code decides the student's 8 missions (out of 12 stations,
  never two of one type), their careers and their answers. All five pathways
  appear in every set. A teacher can hand out a code with `?crew=ABC234`, and
  `?level=challenge` draws less familiar careers from all 188 in the Explorer.
- **Answer key.** `npm run answer-key -- ABC234` prints a student's missions,
  answers and the Explorer sentence behind each answer.
- **Wrong answers** reset the station with a 3-second cooldown and are counted
  per station in local storage, for the future teacher report.

| Command | What it does |
| --- | --- |
| `npm run content` | Rebuilds the career bank from the snapshot; fails if a curated career was renamed or removed, a quoted sentence is gone, or a duty names its own career |
| `npm test` | Rebuilds the bank and checks 6,000 generated mission sets (8 missions, 5 pathways, no ties, every answer re-derived from the bank) |
| `npm run content:snapshot` | Downloads the Explorer's current data and refreshes the snapshot (review the diff) |
| `npm run content:verify-live` | Opens every curated career on the live Explorer in a browser and checks each quoted fact is visible |
| `node scripts/play-test.mjs <url> [code]` | Plays a full mission set in a browser, including one wrong answer |

The build runs `npm run content` and the mission checks before `vite build`.

## Deploying

Vercel project `healthcare-crew-review`. Create preview deployments only;
production is promoted after the teacher approves a preview.
