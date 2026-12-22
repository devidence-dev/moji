# Design

## Context

This change follows `adopt-glass-picker`, which copied mirx's live-backdrop glass (`GlassSurface`, `RoundedMask`) into `src/ui/`. The look was then tuned by eye on the LPX1 test laptop in an isolated headless GNOME Shell 50.1. The pure logic stays in `src/core/` and is Node-tested; GNOME-only code stays in `src/ui/` and `src/platform/`.

## Decisions

### 1. Glass defaults and brightness

`picker-translucency` defaults to 80 and `glassBrightness()` maps it to `Shell.BlurEffect` brightness as `0.8 × value / 80`, so 100 leaves the backdrop undimmed and the shader caps bright backdrops. The schema, `src/core/appearance.js`, the Preferences preview and the README table all use the same default. Button highlight stays at 15; at 28 each highlight style shows its designed strength (`HIGHLIGHT_ALPHAS`).

### 2. Edge light depends on the backdrop

In `src/ui/shaders.js`, the white top and bottom light and the dark side shade use one factor, `edge = 1 - smoothstep(0.35, 0.65, lum / dim)`, where `lum` is the undimmed backdrop luminance. Over dark glass the lines are full strength; over bright glass they fade out. The earlier 0.25 floor (`GLASS_BRIGHT_EDGE`) made the dark side line look like a cut-out, so it is removed from `src/core/tokens.js` and from the preview. The side shade is `GLASS_SIDE_SHADE = 0.35`, softer than Apple's measured 0.58 on purpose: at fractional scales (133 %) the full value reads as a double outline.

`src/ui/pickerPreview.js` draws the same effect with Cairo: the white end mask falls to zero on the right, and the dark line mask does too. The preview is an approximation, as the README already states; the change makes its edges agree with the shader, not with the live blur.

### 3. Smooth edge at fractional scales

The shader's rounded curve used `clamp(0.5 - d, 0, 1)`, one texel wide. The offscreen texture is drawn at a whole scale (2x at 133 %) and shrunk, so the curve was soft or stepped. `RoundedMask` now passes `aa = max(1, resourceScale / stageViewScale)` and uses `clamp(0.5 - d / aa, 0, 1)`, so the anti-aliasing width is one screen pixel in texture pixels.

### 4. Backdrop follows the animation

`GlassSurface.sync()` reads `this.x` and `this.y` instead of `get_transformed_position()`. The transformed position includes the entry scale, so during the 92 % → 100 % grow the blur clone would move away from the picker.

### 5. Animation

`AccentPicker.show()` sets opacity 0 and scale 0.92, then eases to opacity 255 and scale 1 over 180 ms (`EASE_OUT_QUAD`). The pivot is the top edge when the picker is below the cursor and the bottom edge otherwise, so it grows from the edge nearest the cursor. `hide()` eases opacity to 0 over 120 ms and only then calls `_finishHide()`, which clears the backdrop and the buttons. A `_hiding` flag and `remove_all_transitions()` stop a fade-out from hiding a picker opened again in the meantime; stopped transitions do not run `onComplete`. The selection is one `.moji-picker-pill` (St.Widget) behind the letters, placed by `translation_x`. A move eases `translation_x` over 280 ms (`EASE_OUT_CUBIC`) and, at the same time, eases the scale to 1.2 x 0.92 over 100 ms (`EASE_OUT_QUAD`); on completion the scale eases back to 1 over 180 ms. A move during the drop replaces the running eases, so it continues without a jump. The pill fill is set once per `show()`; `_applySelection` only toggles the letter classes.

Moji does not read Shell's enable-animations setting; the Shell's `ease()` honours it (verified on LPX1 headless, task 2.3). Typing does not depend on the animation: the character is committed by the hold session, not by `hide()` completing.

### 6. Dead keys and Compose

While an IBus preedit is showing, the composing keys belong to the input method. `InputMethodHook` now reports `composing: Boolean(Main.inputMethod._preeditVisible && Main.inputMethod._preeditStr)`, `buildEligibilityContext()` passes it through only as a boolean, and `isEligibleContext()` rejects anything other than `composing === false`. A missing snapshot or a non-boolean value therefore disables interception. The hook itself always supplies a boolean, so if the private `Main.inputMethod` fields were renamed, the hook would report `composing: false` and the bypass would silently stop working. The end-to-end dead-key case on GNOME 50.1 covers the current fields; no stable API for preedit state was identified.

The digit selection in `src/core/holdSession.js` now takes only the translated `pickerDigit` from `keyEvent.js`. The ASCII fallback is removed so that the digit path has one source.

### 7. Structure and tests

- `src/core/tokens.js` replaces `src/ui/tokens.js`, so `src/core/appearance.js` no longer imports from the UI layer.
- `prefs.js` builds each page in its own function (`createGeneralPage`, `createAppearancePage`, `createLanguagesPage`) and adds them in order.
- `tests/parity.test.js` is removed. It compared the copied code with mirx, but the look now differs on purpose. The GType prefix check stays as a package test.
- The end-to-end run (`tests/e2e/`) adds a dead-key case: on the `us+intl` layout, the apostrophe key is a dead acute and `a` gives `á`. Only the `on` run without languages uses that layout. Each run now starts from clean extension configuration and data, so one run's settings cannot change the next.

## Risks

- The composing check depends on private Shell fields. A GNOME release that renames them would let the picker intercept dead-key and Compose sequences again. The e2e dead-key case would catch that on a GNOME 50 run.
- The edge thresholds (0.35–0.65) were tuned by eye on the laptop. They may need adjustment after the user's live review.
