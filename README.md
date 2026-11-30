# ORBIT SHIFT

A small arcade survival game built with Phaser 3, TypeScript and Vite. You fly a ship around a planet on one of two orbital rings. Asteroids sweep along both rings, and you survive by switching lanes at the right moment while collecting energy cores for bonus points.

Every visual is drawn procedurally at runtime — there are no sprite sheets — and all sound effects are synthesised with the Web Audio API.

## Play

| Input                         | Action                     |
| ----------------------------- | -------------------------- |
| `SPACE` / `↑` / tap / click   | Switch orbit ring          |
| `M`                           | Mute or unmute audio       |
| `ESC` (on the results screen) | Return to the title screen |

The game is tuned for landscape. Portrait phones show a short "rotate your device" prompt rather than a cramped play area.

## How scoring works

- You earn **1 point** for every 100 ms survived.
- Each **energy core** collected is worth **25 bonus points**.
- Difficulty ramps over the first **two minutes**: orbital speed climbs from 0.72 to about 1.47 rad/s, hazards grow slightly, and the gap between hazards narrows from 1.5 to 0.85 rad (roughly a 0.6 s reaction window at full speed).
- Your best score is saved to `localStorage`, alongside your mute preference.

A typical first run lasts a handful of seconds. With clean reactions the ramp does not stall out — measured with a bot limited to a human-like 0.62 rad reaction window and 180 ms of input lag, runs end around the 85 second mark at roughly 1,300 points.

## Project structure

| Path                          | Description                                                                 |
| ----------------------------- | --------------------------------------------------------------------------- |
| `index.html`                  | Page shell containing the game container.                                   |
| `public/style.css`            | Layout, letterboxing and the portrait rotate prompt.                        |
| `src/main.ts`                 | Application bootstrap.                                                      |
| `src/game/main.ts`            | Game configuration and scene registration.                                  |
| `src/game/art.ts`             | Procedural art helpers (starfield, nebula, planet, ship) and a seeded PRNG. |
| `src/game/systems/Storage.ts` | Guarded `localStorage` access for best score and mute state.                |
| `src/game/systems/Sound.ts`   | Web Audio sound effect synthesis.                                           |
| `src/game/systems/Poki.ts`    | Poki SDK adapter with a safe no-op fallback for non-Poki hosts.             |
| `src/game/scenes`             | `Boot`, `Preloader`, `MainMenu`, `Game`, `GameOver`.                        |

## Available commands

| Command               | Description                                                |
| --------------------- | ---------------------------------------------------------- |
| `npm install`         | Install project dependencies                               |
| `npm run dev`         | Launch a development web server on `http://localhost:8080` |
| `npm run build`       | Create a production build in the `dist` folder             |
| `npm run preview`     | Serve the built `dist` folder locally for a final check    |

## Deploying

Run `npm run build` and upload the **entire contents** of the `dist` folder to a public web server. The build uses a relative `base`, so it also works from a subdirectory.

## Portal / Poki integration

The game is wired for [Poki](https://poki.com) but runs identically without the SDK, so there is a single build for every host.

| Hook | Where it fires |
|------|----------------|
| `Poki.init()` | `Boot` scene, before any other scene starts |
| `gameLoadingFinished()` | `MainMenu.create()`, once the title screen is interactive |
| `gameplayStart()` | `Game.create()`, when the run begins |
| `gameplayStop()` | `Game.die()`, before any ad break |
| `commercialBreak()` | `GameOver.create()`, between runs |

Behaviour notes:

- The SDK script is **only injected on a real host**. On `localhost` (or with `?poki=0`) it is skipped entirely, so local development never makes a network call to the CDN.
- Force the SDK on a staging host with `?poki=1` to test against the real Poki build.
- Every hook is wrapped and the script load has a 4 second timeout, so a blocked or slow CDN can never stall the boot sequence or trap the player.
- While a commercial break is running, the results screen ignores input, so a key press cannot skip or double-fire the ad.
- The portrait "rotate your device" prompt is suppressed inside an iframe, because portals hand the game a fixed 16:9 box on a landscape page.

The build makes **no third-party requests**: the template's `log.js` telemetry and its unused `bg.png` / `logo.png` assets have been removed. Shipped payload is about **317 KB gzipped**.

## Licence

MIT. The Phaser logo and characters are © Phaser Studio Inc.
