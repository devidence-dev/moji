# Design

## Context

Moji currently has no `prefs.js`, no GSettings schema, and no top-bar icon (`extension.js` creates only `AccentController` with `InputMethodHook`, `HoldSession`, and `AccentPicker`). `src/ui/picker.js` resolves light/dark/high-contrast from `St.Settings.get()` on every `show()` and applies `moji-picker-dark`, `moji-picker-light`, or `moji-picker-high-contrast`. `stylesheet.css` highlights `.moji-picker-item-selected` with GNOME's native `-st-accent-color` / `-st-accent-fg-color`.

Brand assets already exist under `icons/` (`moji.svg` uses linear gradient `#13D9E5` → `#118CF5` → `#164FEF`; `moji-symbolic.svg` is a single-colour symbolic icon suitable for the GNOME top bar).

## Goals / Non-Goals

**Goals:**
- A lightweight top-bar indicator matching GNOME Shell 50 conventions (and sibling extension `mirx`).
- A clean Libadwaita `prefs.js` window with a live interactive picker preview, segmented `Adw.ToggleGroup` for `selection-style`, and sliders for `picker-scale` and `picker-opacity` backed by GSettings.
- Immediate updates: changing `selection-style`, `picker-scale`, or `picker-opacity` applies on the next picker open without restarting the extension.
- Testable appearance resolution, scale metrics, and opacity color math in Node (no GNOME imports in `src/core/`), shared between `src/ui/picker.js` and `prefs.js`.

**Non-Goals:**
- Arbitrary hex/RGB colour picker.
- Changing key handling, hold delay, or character sets.
- Adding a runtime disable/pause toggle in the panel menu (extensions are managed via Extensions app / `gnome-extensions`).
- External dependencies or build bundlers.

## Decisions

### GSettings schema and packaging
Add `schemas/org.gnome.shell.extensions.moji.gschema.xml` with path `/org/gnome/shell/extensions/moji/` and three keys:
- `selection-style` (`s`, choices `'moji-gradient'` default, `'monochrome'`, `'system-accent'`)
- `picker-scale` (`i`, range `75`–`150`, default `100`)
- `picker-opacity` (`i`, range `30`–`100`, default `75`) — background glass opacity
- `selection-opacity` (`i`, range `30`–`100`, default `75`) — selected tile highlight opacity
Declare `"settings-schema": "org.gnome.shell.extensions.moji"` in `metadata.json`.
Update `scripts/pack.js` to include `prefs.js`, `icons/`, and `schemas/` and compile `gschemas.compiled` via `glib-compile-schemas --strict` (failing loudly if missing, matching GNOME extension packaging requirements).

### Panel indicator (`src/ui/panelIndicator.js`)
Use `PanelMenu.Button` with `St.Icon` loading `icons/moji-symbolic.svg` via `Gio.FileIcon` (resolved from `extension.dir`). Menu contains:
- Non-interactive `Moji` subtitle header and separator.
- **Preferences** item calling `extension.openPreferences()`.
Add to `Main.panel.addToStatusArea(extension.uuid, indicator)` in `enable()`, and call `indicator.destroy()` and null the reference in `disable()`. Keep the indicator small, local, and completely decoupled from `InputMethodHook` and `HoldSession`.

### Preferences window (`prefs.js`)
Use standard GNOME 50 `ExtensionPreferences` + Libadwaita 1.9 (`Adw.PreferencesPage`, `Adw.PreferencesGroup`, `Adw.ToggleGroup`, `Adw.ActionRow`, `Gtk.Scale`) bound to `this.getSettings()`:
- **Live preview card** at the top of the page rendering a styled GTK4 mockup of the picker (`ú 1` selected, `ü 2`) over a subtle diagonal light/dark backdrop, following `Adw.StyleManager.get_default().dark` and updating immediately when `selection-style`, `picker-scale`, or `picker-opacity` changes.
- **Selection highlight**: segmented `Adw.ToggleGroup` (`Moji gradient`, `Monochrome`, `System accent`).
- **Popup size**: `Gtk.Scale` (`75%`–`150%`, mark at `100%`, value label) bound to `picker-scale`.
- **Background opacity**: `Gtk.Scale` (`30%`–`100%`, mark at `75%`, value label) bound to `picker-opacity`.
- **Highlight opacity**: `Gtk.Scale` (`30%`–`100%`, mark at `75%`, value label) bound to `selection-opacity`.

### Appearance math, translucent gradient, and picker styling
Keep all pure validation and styling math in `src/core/appearance.js` with unit tests:
- `resolveSelectionStyle`, `resolveSelectionStyleClass`
- `resolvePickerScale`, `resolvePickerOpacity`
- `computePickerMetrics(scale)` (font sizes, item min-width/padding/radius, panel padding/spacing/radius)
- `computePickerColors({ appearance, opacity })` (panel glass background RGBA and gradient start/end RGBA; opaque `#111111` and full-opacity gradient in high contrast)
Pass `getAppearanceSettings` callback (reading `selection-style`, `picker-scale`, `picker-opacity` from GSettings) into `AccentPicker` from `extension.js`. Reading on each `show()` guarantees live updates without maintaining extra signal handlers, matching how `St.Settings` is already read.

In `stylesheet.css` and `src/ui/picker.js`:
- `.moji-selection-gradient .moji-picker-item-selected` defaults to translucent `rgba(19, 217, 229, 0.75)` → `rgba(22, 79, 239, 0.75)` (modulated dynamically by `picker-opacity` via inline `St` style on `show()`), white text `#ffffff`.
- `.moji-picker-dark.moji-selection-monochrome .moji-picker-item-selected`: `#f6f5f4` with `#1c1c1e` text.
- `.moji-picker-light.moji-selection-monochrome .moji-picker-item-selected`: `#1c1c1e` with `#f6f5f4` text.
- `.moji-selection-system-accent .moji-picker-item-selected`: `-st-accent-color` / `-st-accent-fg-color`.
- `.moji-picker-high-contrast`: always keeps opaque `#111111` background, solid 2px `#ffffff` border, and opaque selected-tile contrast regardless of `picker-opacity`.

## Risks / Trade-offs

- [`St` CSS gradient limitation] → GNOME `St` natively supports 2-stop gradients (`background-gradient-start`, `background-gradient-end`, `background-gradient-direction`) rather than arbitrary CSS `linear-gradient(...)` with angles/3 stops. Verify visually on GNOME Shell 50.1 that `#13D9E5` → `#164FEF` reads cleanly with white text.
- [Packaging `icons/moji-symbolic.svg`] → `scripts/pack.js` already copies `icons/`. Ensure `icons/moji-symbolic.svg` is tracked in git before committing/releasing.
- [Schema validation in sandbox] → If `glib-compile-schemas` is not installed locally, compile/validate on the GNOME Shell 50.1 host (`192.168.10.85`).
