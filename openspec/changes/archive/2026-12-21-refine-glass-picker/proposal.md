# Proposal

## Why

The glass picker adopted from mirx was heavier than the Apple-like glass intended for Moji. Its edge lines did not suit bright backdrops, its rounded edge looked jagged at fractional display scales, and it appeared without motion. Preferences needed a preview that matched the picker. Two input regressions also needed attention: a dead key or Compose sequence could be intercepted while the input method was still composing, and the mirx parity test no longer described the product.

## What Changes

- **Lighter glass:** the default `picker-translucency` is 80, and the blur brightness is `0.8 × picker-translucency / 80`.
- **Edge light:** a white line and glow on the top and bottom edges and a dark line on the sides. Both fade out over bright backdrops and are absent over the brightest ones.
- **Smooth edge:** the rounded mask anti-aliases one screen pixel at fractional scales (for example 133 %).
- **Preview:** the Preferences preview draws the same edge lines.
- **Animation:** the picker fades in and grows from 92 % to 100 % over 180 ms, from the edge nearest the cursor; the selection pill slides and stretches to the new variant over 280 ms; the picker fades out over 120 ms before its blur and buttons are removed. The picker honours Shell's enable-animations setting (task 2.3). Typing is never delayed.
- **Dead keys and Compose:** the picker does not intercept keys while an input-method preedit is showing, and it fails closed when that state is unknown. Covered by unit tests and an end-to-end dead-key case.
- **Structure:** shared tokens move to `src/core/tokens.js`; Preferences code is split into one function per page; `tests/parity.test.js` is removed; the end-to-end run resets extension settings between runs.

Out of scope: a light style, new settings, any change to hold delay, placement or the list of supported characters, packaging and release, and changes to the mirx repository. Live review of the side edges, animation speed and the picker growing from the top edge are manual checks and remain pending.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `picker-appearance`: glass surface and edge light, default translucency, and new picker animations.
- `panel-and-preferences`: default translucency and the preview's match with the picker.

## Impact

`src/ui/glassSurface.js`, `src/ui/shaders.js`, `src/ui/picker.js`, `src/ui/pickerPreview.js`, `src/core/tokens.js` (moved from `src/ui/`), `src/core/appearance.js`, `src/core/eligibility.js`, `src/core/holdSession.js`, `src/core/inputContext.js`, `src/platform/inputMethodHook.js`, `prefs.js`, `stylesheet.css`, the GSettings schema, `tests/`, `tests/e2e/`, `tests/MANUAL.md` and `README.md`. No new dependencies.
