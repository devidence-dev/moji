# Design

## Context

Moji currently has no `prefs.js`, no GSettings schema, and no top-bar icon (`extension.js` creates only `AccentController` with `InputMethodHook`, `HoldSession`, and `AccentPicker`). `src/ui/picker.js` resolves light/dark/high-contrast from `St.Settings.get()` on every `show()` and applies `moji-picker-dark`, `moji-picker-light`, or `moji-picker-high-contrast`. `stylesheet.css` highlights `.moji-picker-item-selected` with GNOME's native `-st-accent-color` / `-st-accent-fg-color`.

Brand assets already exist under `icons/` (`moji.svg` uses linear gradient `#13D9E5` → `#118CF5` → `#164FEF`; `moji-symbolic.svg` is a single-colour symbolic icon suitable for the GNOME top bar).

## Goals / Non-Goals

**Goals:**
- A lightweight top-bar indicator matching GNOME Shell 50 conventions (and sibling extension `mirx`).
- A clean Libadwaita `prefs.js` window with a single GSettings-backed `selection-style` option.
- Immediate updates: changing `selection-style` applies on the next picker open without restarting the extension.
- Testable selection-style resolution in Node (no GNOME imports in `src/core/`).

**Non-Goals:**
- Arbitrary hex/RGB colour picker.
- Changing key handling, hold delay, or character sets.
- Adding a runtime disable/pause toggle in the panel menu (extensions are managed via Extensions app / `gnome-extensions`).
- External dependencies or build bundlers.

## Decisions

### GSettings schema and packaging
Add `schemas/org.gnome.shell.extensions.moji.gschema.xml` with path `/org/gnome/shell/extensions/moji/` and enum/string key `selection-style` accepting `'moji-gradient'` (default), `'monochrome'`, and `'system-accent'`. Declare `"settings-schema": "org.gnome.shell.extensions.moji"` in `metadata.json`.
Update `scripts/pack.js` to include `schemas/` and compile `gschemas.compiled` via `glib-compile-schemas` when available (failing loudly if missing, matching GNOME extension packaging requirements). Note in `openspec/config.yaml` guidance to report skipped schema validation if `glib-compile-schemas` is absent in the sandbox.

### Panel indicator (`src/ui/panelIndicator.js`)
Use `PanelMenu.Button` with `St.Icon` loading `icons/moji-symbolic.svg` via `Gio.FileIcon` (resolved from `extension.dir`). Menu contains:
- **Preferences** item calling `extension.openPreferences()`.
- Optional non-interactive status header or separator.
Add to `Main.panel.addToStatusArea(extension.uuid, indicator)` in `enable()`, and call `indicator.destroy()` and null the reference in `disable()`. Keep the indicator small, local, and completely decoupled from `InputMethodHook` and `HoldSession`.

### Preferences window (`prefs.js`)
Use standard GNOME 50 `ExtensionPreferences` + Libadwaita (`Adw.PreferencesPage`, `Adw.PreferencesGroup`, `Adw.ActionRow` / `Adw.ComboRow`) bound to `this.getSettings()`.
Expose one clear row for **Selection highlight** with the three choices:
1. **Moji gradient** (`moji-gradient`, default)
2. **Monochrome (Black / White)** (`monochrome`)
3. **GNOME accent colour** (`system-accent`)

### Selection highlight CSS and pure resolver
Create a small pure helper in `src/core/` (e.g., `resolveSelectionStyleClass(selectionStyle)` validating the enum and defaulting to `'moji-selection-gradient'`) with unit tests.
Pass a `getSelectionStyle` callback (reading `settings.get_string('selection-style')`) into `AccentPicker` from `extension.js`. Reading on each `show()` guarantees live updates without maintaining extra signal handlers, matching how `St.Settings` is already read.

In `stylesheet.css`, scope selection styles under `.moji-picker`:
- `.moji-selection-gradient .moji-picker-item-selected`:
  `background-gradient-direction: horizontal;` (or `vertical`) with `background-gradient-start: #13D9E5; background-gradient-end: #164FEF;` (verify in GNOME Shell 50 `St` CSS whether 3-stop or 2-stop `background-gradient-*` is supported; `St` supports 2-stop `background-gradient-start`/`end` with `horizontal`/`vertical`/`radial` directions — confirm exact rendering in GNOME 50.1), white text `#ffffff`.
- `.moji-picker-dark.moji-selection-monochrome .moji-picker-item-selected`:
  `background-color: #f6f5f4;` with dark text `#1c1c1e`.
- `.moji-picker-light.moji-selection-monochrome .moji-picker-item-selected`:
  `background-color: #1c1c1e;` with light text `#f6f5f4`.
- `.moji-selection-system-accent .moji-picker-item-selected`:
  `background-color: -st-accent-color; color: -st-accent-fg-color;`.
- `.moji-picker-high-contrast`: keep opaque background and solid 2px border; ensure selected tile maintains clear contrast in all three `selection-style` modes (e.g., monochrome white tile with black text or strong accent contrast).

## Risks / Trade-offs

- [`St` CSS gradient limitation] → GNOME `St` natively supports 2-stop gradients (`background-gradient-start`, `background-gradient-end`, `background-gradient-direction`) rather than arbitrary CSS `linear-gradient(...)` with angles/3 stops. Verify visually on GNOME Shell 50.1 that `#13D9E5` → `#164FEF` reads cleanly with white text.
- [Packaging `icons/moji-symbolic.svg`] → `scripts/pack.js` already copies `icons/`. Ensure `icons/moji-symbolic.svg` is tracked in git before committing/releasing.
- [Schema validation in sandbox] → If `glib-compile-schemas` is not installed locally, compile/validate on the GNOME Shell 50.1 host (`192.168.10.85`).
