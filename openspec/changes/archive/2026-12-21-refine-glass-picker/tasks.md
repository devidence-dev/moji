# Tasks

## 1. Glass look

- [x] 1.1 Add the white top/bottom light and glow, the dark side line, and their fade over bright backdrops in `src/ui/shaders.js`; remove `GLASS_BRIGHT_EDGE` from `src/core/tokens.js`; verify `npm test` and `npm run lint`.
- [x] 1.2 Draw the same edge light in `src/ui/pickerPreview.js` with Cairo; verify by review and the preview opening on LPX1 (headless). Visual match is in group 7.
- [x] 1.3 Anti-alias the rounded mask over one screen pixel (`aa` uniform in `src/ui/glassSurface.js` and `src/ui/shaders.js`); verify on LPX1 headless at 133 % scale, right side. Left side is in group 7.
- [x] 1.4 Set `picker-translucency` to 80 in the schema and `src/core/appearance.js`; map blur brightness to `0.8 × value / 80`; verify `tests/appearance.test.js` and `tests/schema.test.js` pass.
- [x] 1.5 Verify the backdrop clone stays aligned with the picker after the grow animation (`GlassSurface.sync()` reads `x`/`y`); on LPX1 headless the final image with animations on matched the image with animations off, with no pixel differing.

## 2. Animations

- [x] 2.1 Add the appear (180 ms fade and grow from 92 %), selection (pill slide over 280 ms with a drop stretch) and disappear (120 ms fade, then cleanup) states in `src/ui/picker.js` and `stylesheet.css`; verify each state in slow motion on LPX1 headless.
- [x] 2.2 Verify that a picker opened during its own fade-out is not hidden by the old fade (`_hiding`, stopped transitions); verified on LPX1 headless in slow motion, also disabling the extension mid-fade.
- [x] 2.3 Verify that with GNOME's enable-animations off the picker appears and disappears without animation and still cleans up; verified on LPX1 headless (hidden, no buttons, no blur after closing).
- [x] 2.4 Verify that typing is not delayed while the picker fades in or out; verified on LPX1 headless in slow motion with injected keys (a digit during the fade-in, letters during the fade-out after a digit and after `Esc`). The real-session feel is task 7.5.
- [x] 2.5 Replace the per-button highlight with one sliding pill; verified on LPX1 headless: at rest no pixel differs from the previous version in the four styles, with and without high contrast; slide, stretch, moves mid-slide, wrap-around, animations off and disabling mid-slide checked in slow motion. In a right-to-left session the variants stay left to right and the pill matches the selected letter.

## 3. Dead keys and Compose

- [x] 3.1 Report `composing` from `src/platform/inputMethodHook.js` through `src/core/inputContext.js` into `isEligibleContext()`, which fails closed; verify `tests/eligibility.test.js` and `tests/inputContext.test.js` pass with `npm test`.
- [x] 3.2 Add the dead-key case to `tests/e2e/` (dead acute then `a` gives `á` on `us+intl`); verify on LPX1 headless: `on` 14/14 and `on es` 3/3. The `on` run was made before the final edge/curve fix; see group 6.
- [x] 3.3 Take the digit only from the translated `pickerDigit` in `src/core/holdSession.js`; verify `tests/holdSession.test.js` passes with `npm test`.

## 4. Structure and tests

- [x] 4.1 Move the tokens used by pure modules to `src/core/tokens.js`; verify `npm test` and `npm run check`.
- [x] 4.2 Split `prefs.js` into one function per page (General, Appearance, Languages); verify `npm run check`; the three pages opened on LPX1 headless.
- [x] 4.3 Remove `tests/parity.test.js`; verify `npm test` (105 pass).
- [x] 4.4 Reset extension settings and data between e2e runs in `tests/e2e/run.sh` and `tests/e2e/driver.py`; verify by the LPX1 e2e runs in 3.2.

## 5. Documentation

- [x] 5.1 Update `README.md` (features with the animation bullet, the preferences table with defaults 80 and 15, known limits) and `tests/e2e/README.md` (16 cases); verify by review.
- [x] 5.2 Add the animation rows to `tests/MANUAL.md`, each marked Pending until run; verify by review.

## 6. Integration validation

- [x] 6.1 Run `npm test`: 105 pass.
- [x] 6.2 Run `npm run lint` and `npm run check`: clean.
- [x] 6.3 Run `openspec validate refine-glass-picker --strict`: valid.
- [x] 6.4 Run `npm run pack`: 26 files, includes `src/core/tokens.js` (`glib-compile-schemas` ran on LPX1 through a wrapper; `zip` through the Python fallback).
- [x] 6.5 Re-run the e2e suite on LPX1 against the current code: `on` 16/16 (with the reopen-mid-fade case, which fails when `show()` stops resetting `_hiding`, and the pill-position case, which fails when the pill is centred), `on es` 3/3, `off` 1/1.

## 7. Manual checks (GNOME session, user)

- [x] 7.1 Review both side edges live on LPX1 on light and dark backdrops; approved by the user in the LPX1 real session on 2026-12-22, after softening the side line to 0.35.
- [x] 7.2 Judge the animation speed (180 ms appear, 280 ms pill slide and drop, 120 ms disappear) on LPX1; approved by the user in the LPX1 real session on 2026-12-22. The first pass (120/100/80 ms, from 96 %, highlight cross-fade) was barely noticeable, so the times were raised and the sliding pill replaced the cross-fade.
- [x] 7.3 Check the picker growing from the top edge when it opens below the cursor; checked on LPX1 headless (pivot at the top edge mid-grow, screenshots in slow motion).
- [x] 7.4 Compare the Preferences preview with the live picker at the same settings; approved by the user in the LPX1 real session on 2026-12-21.
- [x] 7.5 Check typing during the fades (task 2.4); approved by the user in the LPX1 real session on 2026-12-21.
