# Tasks

## 1. Schema, packaging, and selection style resolver

- [x] 1.1 Create `schemas/org.gnome.shell.extensions.moji.gschema.xml` with `selection-style` (`moji-gradient` default, `monochrome`, `system-accent`) and add `settings-schema` to `metadata.json`; verify schema validity with `glib-compile-schemas --strict` (report if unavailable locally).
- [x] 1.2 Add a pure selection-style resolver helper under `src/core/` (e.g. `src/core/appearance.js`) with Node unit tests covering all three modes and invalid/missing fallbacks; verify with `npm test`.
- [x] 1.3 Update `scripts/pack.js` (and `scripts/check.js` if needed) to include `schemas/` and compile `gschemas.compiled` during packaging; verify with `npm run check` and `npm run pack`.

## 2. Panel indicator and preferences window

- [x] 2.1 Implement `src/ui/panelIndicator.js` using `PanelMenu.Button` and `icons/moji-symbolic.svg` with a Preferences menu item, and wire its lifecycle (`enable`/`disable`) in `extension.js`; verify `npm run check` and `npm run lint`.
- [x] 2.2 Implement `prefs.js` using Libadwaita `ExtensionPreferences` with a `selection-style` combo row bound to GSettings; verify `npm run check` and `npm run lint`.

## 3. Picker highlight styles

- [x] 3.1 Update `src/ui/picker.js` to read `selection-style` on every `show()` via an injected getter from `extension.js` and apply the corresponding style class; verify with `npm run check` and `npm run lint`.
- [x] 3.2 Update `stylesheet.css` with `.moji-selection-gradient`, `.moji-selection-monochrome` (dark and light variants), `.moji-selection-system-accent`, and high-contrast readability rules; verify `St` CSS gradient compatibility and `npm run lint`.
- [x] 3.3 Update `README.md` and `tests/MANUAL.md` with panel indicator, preferences, and selection-style checks; verify by review.

## 4. Integration validation

- [x] 4.1 Run `npm test`, `npm run check`, `npm run lint`, and `npm run pack`; verify all pass.
- [x] 4.2 (GNOME session, user) Install and test on GNOME Shell 50: panel icon visibility & removal on disable, opening Preferences, switching all three `selection-style` modes live in dark/light/high-contrast, scale/opacity sliders, live preview, and gradient legibility; record in `tests/MANUAL.md`.

## 5. Preferences polish: translucent gradient, segmented tabs, scale & opacity sliders, and live preview

- [x] 5.1 Extend `schemas/org.gnome.shell.extensions.moji.gschema.xml` with `picker-scale` (`75`–`150`, default `100`) and `picker-opacity` (`30`–`100`, default `75`), and extend `src/core/appearance.js` + `tests/appearance.test.js` with pure scale clamping, opacity clamping, scaled layout metrics, and translucent color helpers; verify with `npm test` and `glib-compile-schemas --strict`.
- [x] 5.2 Update `src/ui/picker.js`, `extension.js`, and `stylesheet.css` to apply `picker-scale` and `picker-opacity` (including translucent Moji gradient) live on every `show()` while keeping high-contrast opaque; verify with `npm run check` and `npm run lint`.
- [x] 5.3 Update `prefs.js` with a live interactive picker preview, `Adw.ToggleGroup` segmented selector for `selection-style`, and `Gtk.Scale` sliders for `picker-scale` and `picker-opacity`; verify with `npm run check` and `npm run lint`.
- [x] 5.4 Update `README.md` and `tests/MANUAL.md`, run `npm test`, `npm run check`, `npm run lint`, `npm run pack`, test in headless GNOME Shell 50.1 on `LPX1` (including screenshots of Preferences and scaled/translucent picker), and reinstall on `LPX1` for user verification.
- [x] 5.5 Split background (`picker-opacity`) and highlight (`selection-opacity`) translucency into independent GSettings keys, pure helpers, picker rendering, and Preferences sliders; verify with `npm test`, `npm run check`, `npm run lint`, `npm run pack`, headless GNOME 50.1 verification, and reinstall on `LPX1`.
