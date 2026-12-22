# Tasks

## 1. Blur spike (go/no-go gate, must pass before anything else)

Nothing in groups 2–4 starts until 1.6 records GO. The spike code lives in a scratch branch or a throwaway file and is not merged as-is.

- [x] 1.1 Read mirx `src/ui/glassSurface.js`, `src/ui/shaders.js` and `temp/mirx-vidrio/VIDRIO.md` ("Límites del CSS", "Falta probar"); verify by writing the variant plan into `design.md` §4 if it differs.
- [x] 1.2 Set up the isolated GNOME Shell 50 on the LPX1 test laptop: headless as in `tests/e2e/driver.py`, `--devkit` for visual checks (`design.md` §4). **(Needs the user to confirm the machine; do not install packages.)**
- [x] 1.3 **Variant A:** prototype a `Clutter.Clone` of `global.window_group` as the backdrop, inside a clipped box with `MojiRoundedMask` and an `ACTOR`-mode blur. Verify it renders in the isolated Shell and the log shows no errors.
- [x] 1.4 **Variant B:** prototype `Shell.BlurEffect` `BACKGROUND` mode on a backdrop wrapped by a masked `RoundedClip`. Run only if A fails a check in 1.5.
- [x] 1.5 Run the seven checks from `design.md` §4 for the variant under test: rounded corners at 400 % magnification (1x and 2x), live alignment within 1 physical px, fractional scale (125 %, 150 %), two monitors with different scales, frame stutter with a video under the picker, no self-reflection after repeated show/hide/move, and cleanup on disable with no Shell errors. Record results per check in `tests/MANUAL.md` ("Spike: picker glass"). **(GNOME session, user review of the visuals.)** Headless checks run; user visual review and real video pending. Approved by the user in the LPX1 real session on 2026-12-21; video under the picker, 200 % and 400 % magnification were not reported.
- [x] 1.6 Record the decision in `design.md` §4 ("Spike results"): GO with variant A or B, or NO-GO. Verify by review that the record lists every check with pass/fail and the frame measurement.
- [x] 1.7 If NO-GO: stop, record the failed check in `design.md`, and ask the user to confirm fallback F (`design.md` §5). Do not continue to group 2 without that answer. Not triggered (1.6 is GO). N/A: not triggered.

## 2. Picker glass look

Starts only after GO in 1.6. Use the variant recorded there.

- [x] 2.1 Copy the spike-proven `GlassSurface` into `src/ui/glassSurface.js`, with both corrections from `design.md` §4 "Spike results" (per-actor clones, mask padding), with `Moji*` GType names and the origin header; copy the `RoundedMask` declarations into `src/ui/shaders.js`; copy only the needed tokens into `src/ui/tokens.js`. Verify: `npm test` passes; `grep -rn "GTypeName: 'Mirx"` returns nothing.
- [x] 2.2 Add the pure resolvers and brightness mapping to `src/core/appearance.js`: `glass` default and the four-value `selection-style` list, `picker-translucency` (0–100, default 80), `picker-button-opacity` (0–100, default 28), and `glassBrightness`. Remove the light palette and `selection-opacity` helpers. Verify: `tests/appearance.test.js` updated and passing.
- [x] 2.3 Add `computePickerMetrics` values for the 42 px round button, pill radius 30 and the 8/10 px panel padding, scaled by `picker-scale`. Verify: metric tests for 75, 100 and 150.
- [x] 2.4 Rewrite `src/ui/picker.js` to use `MojiGlassSurface`, the separate shadow widget, round variant buttons with characters and index labels, and the four highlight styles. Remove the inset backdrop and light and dark classes. Keep placement, `show`, `move`, `hide` and `destroy` signatures and the `reactive: false` / `can_focus: false` flags. Verify: `npm test` and `npm run check`; the picker still has no focus (review).
- [x] 2.5 Rewrite `stylesheet.css` to the `moji-` classes from the mirx stylesheet (no `var()`, `calc()`, `linear-gradient()`, `opacity`, `backdrop-filter` or multi-shadow `box-shadow`). Verify: `npm run lint` passes; the shell loads the stylesheet with no warnings in the isolated session (1.2 setup).
- [x] 2.6 Ensure cleanup: the blur, clone, shadow and chrome are removed on `hide` and `destroy`, and on extension disable with the picker open. Verify: test `destroy` order by review; disable test in the isolated session (**GNOME session, user**). Verified in isolated headless GNOME Shell 50.1 (2 disable-while-open cycles, disposed-actor guards added, 0 Shell errors).
- [x] 2.7 Wire the `GlassSurface` translucency and button highlight update to the next `show` call (no restart). Verify: `tests/appearance.test.js` covers the mapping; isolated session check (**GNOME session, user**).

## 3. Settings and preferences

- [x] 3.1 Update `schemas/org.gnome.shell.extensions.moji.gschema.xml`: add `selection-style` value `glass` with default `glass`; add `picker-translucency` (range 0–100, default 80) and `picker-button-opacity` (range 0–100, default 28); remove `picker-opacity` and `selection-opacity`; update the `show-panel-indicator` summary to "Show icon in top bar". Verify: `glib-compile-schemas --strict --dry-run schemas` passes; schema test in `tests/schema.test.js` checks keys, ranges and defaults.
- [x] 3.2 Rewrite `prefs.js` pages: General (hold delay, "Show icon in top bar"), Appearance (selection-style toggle with four labels, "Popup size", "Glass translucency", "Button highlight", preview group), Languages. Remove the CSS-provider preview. Verify: `npm run check` and `npm run lint`.
- [x] 3.3 Implement the preview as a read-only `Gtk.DrawingArea` (Cairo) drawing a synthetic wallpaper, one pill bar and sample variants with the selected style; redraw on each relevant setting change; disconnect signals on window close. Verify: `npm run lint`; preview check in the preferences window (**GNOME session, user**). Implemented and opens cleanly in headless; visual review in real session pending. Approved by the user in the LPX1 real session on 2026-12-21; video under the picker, 200 % and 400 % magnification were not reported.

## 4. Panel menu, README and manual checks

- [x] 4.1 Update `src/ui/panelIndicator.js`: remove the disabled title item and separator; keep one `Preferences` action via `menu.addAction`. Verify: `npm run check`; panel check in isolated session (**GNOME session, user**).
- [x] 4.2 Update `README.md`: mirx section order, preference names and defaults, known limits (no light style, blur needs the spike's verified variant), and a "Part of the devidence suite" section linking to mirx. Verify: review against `design.md` §9; no broken links.
- [x] 4.3 Update `tests/MANUAL.md`: replace the picker-appearance checks (light style, gradient default, opacity sliders) with glass checks (dark glass, corners, translucency, highlight styles, high contrast, scale, cleanup); add the spike record. Verify: review; each new check is marked pending until run.
- [x] 4.4 Update `tests/e2e/` expectations only if the e2e run changes (selection style default, keys). Verify: review; headless e2e run on LPX1 passed (`off` 1/1, `on` 13/13, `on es` 3/3).

## 5. Integration validation

- [x] 5.1 Run `npm test`, `npm run check`, `npm run lint` and `npm run glsl` (or record that it is skipped if `scripts/glsl-check.js` was not copied). Verify: all pass; paste the output summary into the change. (`npm run glsl` omitted per `design.md` §10; Biome run excluding `temp/`.)
- [x] 5.2 Run `npm run pack` and confirm the zip contains the new `src/` files and `schemas/` and no mirx files. Verify: `tests/package.test.js` updated and passing. (Schema validated and zip contents verified on LPX1: 25 files, all new `src/` modules and `schemas/` present, 0 mirx files.) Run 2026-12-21: 26 files, no mirx files; `glib-compile-schemas` ran on LPX1 through a wrapper, `zip` through the Python fallback.
- [x] 5.3 Run `openspec validate adopt-glass-picker --strict`. Verify: valid.
- [x] 5.4 (GNOME session, user) Run the picker and appearance checks in `tests/MANUAL.md` on the test laptop and record results. Leave any unrun check pending. Approved by the user in the LPX1 real session on 2026-12-21; video under the picker, 200 % and 400 % magnification were not reported.
