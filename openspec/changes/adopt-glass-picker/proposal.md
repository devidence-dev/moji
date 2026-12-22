# Proposal

## Why

Moji and mirx ship as one suite, and mirx 0.2.0 introduced the "Vidrio" look: dark, blurred, rounded glass with translucent white highlights. The accent picker still uses the older translucent-panel style with a cyan-blue gradient, light and dark variants, and different preference names. Adopting Vidrio unifies the experience without changing how the picker behaves.

## What Changes

- **Spike first:** before any other work, test whether a live backdrop (a `Clutter.Clone` of `global.window_group`) plus mirx's rounded-mask shader gives a clean, rounded blur over live content. The result is a go/no-go gate (see tasks.md).
- Picker is always dark glass, like mirx. **BREAKING:** the light style is removed.
- Picker is a rounded bar (radius 22) with a 46×60 px button (radius 16) per variant, blur at brightness 0.55 with radius 12 and edge refraction, a separate shadow widget, and a 0.24-alpha 1px white border.
- Default selection highlight is translucent white with a border. The `moji-gradient` and `system-accent` styles remain selectable; `monochrome` remains too, and is flagged as a candidate for removal.
- High contrast stays opaque with a solid border.
- Preferences use mirx's names, with moji's own defaults: "Glass translucency" (100) and "Button highlight" (15), replacing "Background opacity" and "Highlight opacity". No migration: moji has no published release.
- Preferences page order matches mirx: General, Appearance (with a live preview), Languages.
- The panel switch is titled "Show icon in top bar". The panel menu and README follow mirx's structure and cross-mention the suite.
- Copied mirx modules are renamed with `Moji*` GType names so both extensions can share a gnome-shell process.

Out of scope: a shared library between the two extensions, light-mode styling, new tools or shortcuts, changes to key handling, placement, eligibility or hold timing, and GNOME Shell versions other than 50.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `picker-appearance`: glass look, selection styles, translucency and button highlight settings, and removal of the light style.
- `panel-and-preferences`: preference names, defaults, page order, preview, and panel switch title.

Unchanged: `accent-input`.

## Impact

- Code: `src/ui/picker.js` (rewritten around the glass surface), new `src/ui/glassSurface.js`, `src/ui/shaders.js`, `src/ui/tokens.js` (copied from mirx, `Moji*` names), `src/core/appearance.js`, `prefs.js`, `src/ui/panelIndicator.js`, `stylesheet.css`, `schemas/`.
- Tests: `tests/appearance.test.js`, new shader tests, `tests/package.test.js`; `tests/MANUAL.md`, `README.md`, `tests/e2e/` expectations.
- Dependencies: none added. Each extension still packages alone.
