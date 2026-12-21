# Tasks

## 1. Schema, packaging, and selection style resolver

- [ ] 1.1 Create `schemas/org.gnome.shell.extensions.moji.gschema.xml` with `selection-style` (`moji-gradient` default, `monochrome`, `system-accent`) and add `settings-schema` to `metadata.json`; verify schema validity with `glib-compile-schemas --strict` (report if unavailable locally).
- [ ] 1.2 Add a pure selection-style resolver helper under `src/core/` (e.g. `src/core/appearance.js`) with Node unit tests covering all three modes and invalid/missing fallbacks; verify with `npm test`.
- [ ] 1.3 Update `scripts/pack.js` (and `scripts/check.js` if needed) to include `schemas/` and compile `gschemas.compiled` during packaging; verify with `npm run check` and `npm run pack`.

## 2. Panel indicator and preferences window

- [ ] 2.1 Implement `src/ui/panelIndicator.js` using `PanelMenu.Button` and `icons/moji-symbolic.svg` with a Preferences menu item, and wire its lifecycle (`enable`/`disable`) in `extension.js`; verify `npm run check` and `npm run lint`.
- [ ] 2.2 Implement `prefs.js` using Libadwaita `ExtensionPreferences` with a `selection-style` combo row bound to GSettings; verify `npm run check` and `npm run lint`.

## 3. Picker highlight styles

- [ ] 3.1 Update `src/ui/picker.js` to read `selection-style` on every `show()` via an injected getter from `extension.js` and apply the corresponding style class; verify with `npm run check` and `npm run lint`.
- [ ] 3.2 Update `stylesheet.css` with `.moji-selection-gradient`, `.moji-selection-monochrome` (dark and light variants), `.moji-selection-system-accent`, and high-contrast readability rules; verify `St` CSS gradient compatibility and `npm run lint`.
- [ ] 3.3 Update `README.md` and `tests/MANUAL.md` with panel indicator, preferences, and selection-style checks; verify by review.

## 4. Integration validation

- [ ] 4.1 Run `npm test`, `npm run check`, `npm run lint`, and `npm run pack`; verify all pass.
- [ ] 4.2 (GNOME session, user) Install and test on GNOME Shell 50: panel icon visibility & removal on disable, opening Preferences, switching all three `selection-style` modes live in dark/light/high-contrast, and gradient legibility; record in `tests/MANUAL.md`.
