# Gamebook Graph Tracker

A mobile-first tool for tracking progress through paragraph/gamebook-style games (choose-your-own-adventure books) as a node graph, built with [vis-network](https://visjs.github.io/vis-network/). Runs entirely offline in the browser — no backend, no build step required to use it.


![Screenshot](asset/screen.png)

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
build.js              Merges src/ into dist/game_tracker.html, stamps version + commit hash
VERSION                Current major.minor version (bump by hand)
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

The app manages multiple games from an in-app menu, autosaving each to the browser's `localStorage`. To back up or transfer a game, use **⋮ → Export (.json)** on a game tile to download a save file, and **+ New game → Load from file (.json)** to import one back in as a new game.

## Versioning

The main menu shows a build stamp (`v<major.minor> · <commit hash>`) in the bottom corner. The version number comes from the `VERSION` file at the repo root — bump it by hand when you want it to change. The commit hash is read from git automatically at build time (`node build.js`); a `-dirty` suffix means the build was made with uncommitted changes. In `src/index.html` (dev mode, no build step), this always shows a static placeholder since there's no build step to stamp it.

## Language

Switch between Polish and English from the in-game options panel (⚙️ → language dropdown). To add another language, copy `src/i18n/en.js`, translate the values (keep the keys identical), add a `<script src="i18n/xx.js">` tag in `src/index.html`, and add it to the language dropdown.

## License

All original code in this repository is proprietary — see [LICENSE](LICENSE). The vendored library at `src/vendor/vis-network.js` is third-party software distributed under its own license (Apache-2.0/MIT, see the header of that file); it is not covered by this repo's license.
