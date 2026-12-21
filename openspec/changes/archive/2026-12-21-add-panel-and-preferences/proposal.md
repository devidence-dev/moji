# Proposal

## Why

After shipping the frosted glass picker, users have no panel icon or preferences window to inspect Moji or customize it. On Ubuntu, the default GNOME accent colour (`orange`) also clashes with Moji's cyan-blue identity. Users want a quick panel indicator (matching sibling extension `mirx`) and a settings window to choose how the selected picker item is highlighted.

## What Changes

- Existing: no panel indicator, no `prefs.js`, no GSettings schema, and the selected picker tile always uses GNOME's `-st-accent-color` / `-st-accent-fg-color`.
- New: a top-bar panel indicator using `icons/moji-symbolic.svg` with a minimal menu to open Preferences (and show status/about metadata).
- New: a GTK4/Libadwaita `prefs.js` preferences window backed by a new GSettings schema `org.gnome.shell.extensions.moji` (`settings-schema` in `metadata.json`), featuring a live interactive picker preview, a segmented `Adw.ToggleGroup` selector for highlight style, a scale slider (`picker-scale`, `75%`–`150%`, default `100%`), a background opacity slider (`picker-opacity`, `30%`–`100%`, default `75%`), and a highlight opacity slider (`selection-opacity`, `30%`–`100%`, default `75%`).
- New: a `selection-style` setting with three modes for the highlighted picker tile:
  1. `moji-gradient` (**default**): Moji's translucent cyan-to-blue brand gradient (`#13D9E5` → `#164FEF`, matching `icons/moji.svg`, modulated by `picker-opacity`).
  2. `monochrome`: high-contrast black or white tile following the current light/dark system style (black fill with white text in light mode; white fill with dark text in dark mode).
  3. `system-accent`: GNOME's system accent colour (`-st-accent-color` / `-st-accent-fg-color`).
- High contrast continues to override translucent glass with an opaque surface and solid border while keeping the selected tile clearly distinguishable regardless of `picker-opacity`.

Out of scope: custom user colour pickers, hold-delay tuning, language/character-set selection, pointer selection inside the picker, panel toggle to disable typing interception, and localization.

## Capabilities

### New Capabilities

- `panel-and-preferences`: top-bar indicator, preferences window, and GSettings persistence.

### Modified Capabilities

- `picker-appearance`: selected-item highlight now supports `moji-gradient` (default), `monochrome`, and `system-accent` while preserving high-contrast readability.

## Impact

`metadata.json`, new `schemas/org.gnome.shell.extensions.moji.gschema.xml` (compiled in `scripts/pack.js` / build), new `prefs.js`, new `src/ui/panelIndicator.js`, `extension.js`, `src/ui/picker.js`, `stylesheet.css`, `src/core/appearance.js` (or small helper with tests), `scripts/check.js`, `tests/MANUAL.md`, and `README.md`. No new npm dependencies.
