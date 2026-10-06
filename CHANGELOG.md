# Changelog

## 1.1

### Added
- Per-game "Total paragraphs in book" setting (Settings → Game). When set,
  progress is measured against the whole book instead of only discovered
  paragraphs: the top bar shows explored/total with a percentage, an
  "Undiscovered" counter; the statistics overlay and the
  game list tiles show the same progress.

## 1.0

### Changed
- Full rewrite from vanilla JS to modular TypeScript, built with Vite into a
  single-file HTML output. Code is now split into `core` (app shell, state
  stores, storage, i18n) and `modules` (graph, panel, inventory, dice,
  combat, menu, options, findings-list), each with its own translations.

## 0.2

### Added
- Combat system (Gonitwa Cieni — Walka): configurable rounds, enemy HP/damage,
  player HP, and armor bonus, with an attack-roll animation and running combat
  log.
- Automatic storage backend selection: the app now works both hosted on a
  server with the save API and opened locally as a single HTML file, using
  the same build. It picks `localStorage` when opened via `file://` or when
  the save API isn't reachable, and the API otherwise — no configuration
  needed.
- App version shown in the main menu.

### Removed
- Checkpoint (save-point) feature — replaced by per-paragraph inventory
  snapshots, which serve the same purpose more transparently.

### Changed
- Internal cleanup pass: consolidated the saved-game data shape into one
  builder (reduces risk of a field being saved inconsistently), added a
  single place that updates player inventory so it can't drift out of sync,
  merged duplicate dice-roll-animation code shared by dice rolls and combat,
  and unified how paragraph status colors are looked up.
- Various translation and UI polish.

## 0.1

- Initial tracked release: paragraph graph editor, dice roller, inventory
  tracking, save/load via server API, import/export, layout controls,
  Polish/English translations.
