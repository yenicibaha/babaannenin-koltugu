# Babaannenin Koltuğu (Grandma's Couch)

A short 3D digging game that runs in the browser. Grandma's ring slips between the couch cushions, you reach in, and the couch swallows you. Now you are the size of a thumb: dig, find things, sell them, upgrade your tools and go deeper. The further down you go, the further back in time you travel: today, the 1990s, the 1960s, and 1964 at the very bottom.

**Play:** https://baha.is-a.dev/babanneminkoltugu (on a computer, with keyboard and mouse). The in-game text is in Turkish.

![Main menu](docs/screenshot.jpg)

Built with TypeScript, Three.js and Vite. All models, textures, sounds and music are generated in code; there are no external assets.

## Running it

```bash
npm install
```

```bash
npm start
```

This opens `http://127.0.0.1:5103`. Requires Node 20.19 or newer.

## Controls

| Key | Action |
| --- | --- |
| Mouse | Look around |
| W A S D / arrows | Move |
| Left click or F (hold) | Dig, hit bedbugs |
| Space | Jump; hold against a wall to climb. Skips the opening film |
| R | Pull the rope: up to the surface, or back down to where you were |
| E | Talk to Nuri the junk dealer, pick up the ring |
| Tab | Memory album |
| Esc | Pause and settings |

In the shop, F sells everything and 1, 2, 3 buy a tool, bag or lamp.

## How it plays

- The goal is the ring, about 70 cm down. The line at the top shows the distance left and what to do next.
- Glowing spots in the stuffing are buried items. Nuri buys them for buttons, the local currency.
- The larger orange glows are memories. All nine are optional and tell grandma's life from end to beginning.
- When the battery runs out, the rope pulls you up and you keep your items.
- Bedbugs attack now and then. They stretch before they leap, so hit them at that moment. Lose all five hearts and you drop up to three items.
- Wooden beams cannot be dug. Springs bounce you.
- Progress is saved automatically in the browser.

## Code

- `src/core/`: the game rules, independent of rendering. Terrain, meshing, items, bedbugs, economy, physics and saves. Balance values live in `config.ts`.
- `src/view/`: Three.js scenes, models, textures and particles, plus depth of field (`lens.ts`), the whirlpool transitions (`vortex.ts`) and the cushions (`puff.ts`).
- `src/film.ts`: shots, subtitles and sound cues of the opening film.
- `src/audio.ts`, `src/ui.ts`, `src/main.ts`: sound, interface and game flow.

The terrain is a 48×192×48 voxel distance field split into 108 chunks, and digging only rebuilds the chunks it touches. Physics runs at a fixed 60 steps per second and is interpolated for display. Resolution drops automatically when frames are missed.

Code comments and test names are in Turkish.

## Tests

```bash
npm test
```

```bash
npm run build
```

The tests cover inventory, economy, saves, digging, bedbugs and the couch frame. In `bastan-sona.test.ts` a bot plays the whole game down to the ring without teleporting or cheating.

In development mode the browser console also offers `await gelistirici.bot(8)` (a bot plays at 8× speed), `gelistirici.botDur()` (stop it) and `await gelistirici.atla(-32, 3, 2)` (jump to a depth with a given tool and lamp). None of this is in the production build.
