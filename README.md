# Gamebook Graph Tracker

A mobile-first tool for tracking progress through paragraph/gamebook-style games (choose-your-own-adventure books) as a node graph, built with [vis-network](https://visjs.github.io/vis-network/). Runs entirely offline in the browser — no backend, no build step required to use it.

## Project layout

```
src/                 Development source (split into modules, edit these)
  index.html          Page shell + markup
  css/style.css       Styles
  js/*.js             App logic, loaded as plain global-scope scripts
  i18n/pl.js, en.js    Translation strings (Polish / English)
  vendor/             Third-party libraries (vis-network)
dist/                 Production build output (generated, gitignored)
  game_tracker.html    Single self-contained HTML file — everything inlined
build.js              Merges src/ into dist/game_tracker.html
saves/                Example save files (.json)
```

## Development

Open `src/index.html` directly in a browser — no server, no build step needed. Edit any file under `src/` and refresh to see changes.

## Production build

The app can still be distributed as a single portable HTML file. To build it:

```
node build.js
```

This inlines the vendor library, CSS, and all JS modules (in the order declared in `src/index.html`) into `dist/game_tracker.html`.

If `node` isn't available locally, run the build inside Docker (works via WSL on Windows):

```
docker run --rm -v "$(pwd)":/app -w /app node:20 node build.js
```

## Saving games

The app manages multiple games from an in-app menu, autosaving each to the browser's `localStorage`. To back up or transfer a game, use the **Eksport (.json)** button inside a game to download a save file, and **Wczytaj (.json)** (or the "Load from file" option on the new-game menu) to import one back in as a new game.

## Language

Switch between Polish and English from the in-game options panel (⚙️ → language dropdown). To add another language, copy `src/i18n/en.js`, translate the values (keep the keys identical), add a `<script src="i18n/xx.js">` tag in `src/index.html`, and add it to the language dropdown.

## License

All original code in this repository is proprietary — see [LICENSE](LICENSE). The vendored library at `src/vendor/vis-network.js` is third-party software distributed under its own license (Apache-2.0/MIT, see the header of that file); it is not covered by this repo's license.
