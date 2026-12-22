# Design

## Context

The picker (`src/ui/picker.js`) is a non-reactive `St.BoxLayout` over a rectangular `Shell.BlurEffect` in `BACKGROUND` mode, inside a `BinLayout` container in top chrome. Its panel is a translucent dark or light box with 10 px radius and gradient or accent highlights. Appearance values come from `src/core/appearance.js`, which is pure and Node-tested.

mirx 0.2.0 (`src/ui/glassSurface.js`, `src/ui/shaders.js`, `src/ui/tokens.js`, `stylesheet.css`, `prefs.js`) draws a "Vidrio" glass surface: a frozen screenshot in an `ACTOR`-mode `Shell.BlurEffect` at brightness `0.42 × translucency / 80`, clipped to a rounded rectangle by a GLSL `RoundedMask`, with a separate shadow widget. `Shell.BlurEffect` ignores `border-radius`, so the mask is required (see `temp/mirx-vidrio/VIDRIO.md`).

The key difference: mirx blurs a frozen capture; the picker floats over live content. The live backdrop source is the open question that phase 1 answers.

## Decisions

### 1. Suite decisions (confirmed by the user)
- The picker is always dark glass. The light style is removed. High contrast stays opaque with a solid border.
- The default highlight is translucent white with a 1 px border (mirx's `.mirx-tool:checked`).

### 2. Code is copied, not shared
Each extension packages alone (`scripts/pack.js` copies `src/`, `schemas/` and root files of one repository). A shared library would need a third package or a git submodule and a second release train. Copy `glassSurface.js` (rename it `src/ui/glassSurface.js`), the `RoundedMask` declarations from `shaders.js`, and only the tokens the picker uses (`CORNER_RADIUS`, `BLUR_RADIUS`, the white alpha values) into moji's `src/ui/tokens.js`. Each copied file keeps a header line: `Adapted from mirx 0.2.0 (src/ui/glassSurface.js); keep in sync by hand.` Tests in `tests/` do not depend on mirx.

### 3. GType names
Both extensions run in one gnome-shell process, and GObject type names are process-global. Every registered type is named `Moji*` (`MojiGlassSurface`, `MojiRoundedMask`, `MojiRoundedClip`). A test fails if `src/` or `prefs.js` contains `GTypeName: 'Mirx`.

### 4. Phase 1: blur spike (go/no-go gate)
Run on the LPX1 test laptop in an isolated headless GNOME Shell 50, reusing the `tests/e2e/driver.py` setup (`--headless --virtual-monitor`). Visual checks use `dbus-run-session gnome-shell --devkit --wayland` as in `tests/MANUAL.md`. `--nested` no longer exists in GNOME 50. Never in the user's session. Checks 3 and 4 need real hardware or several virtual monitors; record them as pending if unavailable.

Two variants, tested in order:

- **Variant A (clone):** `Clutter.Clone` of `global.window_group`, translated so the clone pixel under the picker matches the stage pixel. Shell `ACTOR` blur on a clipped box containing the clone, masked by `MojiRoundedMask`.
- **Variant B (background blur, masked):** keep `Shell.BlurEffect` in `BACKGROUND` mode, as moji does today, on a backdrop actor; wrap it in a `RoundedClip` so the parent's mask clips the blur output to the pill.

Checks (each must pass for GO):
1. Rounded corners at radius 30 show no rectangular blur bleed at 400% magnification (1x and 2x scale).
2. Live content alignment: move a window under the picker and confirm the blurred content matches the unblurred content at the picker edge, within 1 physical pixel.
3. Fractional scale (125 %, 150 %).
4. Multiple monitors with different scale factors; the picker on each.
5. Performance: no visible stutter when the picker shows and moves while a video plays in a window under it; frame timing recorded in `tests/MANUAL.md`.
6. No self-reflection: the picker is in top chrome, outside `window_group`, so variant A should not capture it. Confirm no picker pixels appear in its own blur after repeated show, hide and move.
7. Cleanup: disable the extension with the picker open and confirm clone, effects and chrome are removed with no Shell errors.

Outcome: GO if A passes all checks, else B passes all checks, which becomes the implementation. If neither passes, stop before phase 2 and take the fallback below, recording the result here.

### Spike results (2026-12-21): GO with variant A, corrected

Headless GNOME Shell 50.1 on LPX1 at 100, 125, 150, 200 % and two monitors (100 % + 150 %). Per-check table in `tests/MANUAL.md`. Visual review in a real session is still pending.

Variant A works only with two corrections, both required in phase 2:

- **Do not clone `global.window_group`.** Its allocation is 0×0 (so is the background group's), and its clone paints nothing. Walk its visible children, recurse into 0×0 groups, clone each sized actor and bind the clone position with `Clutter.BindConstraint` (X and Y, offset = pad − picker origin).
- **The mask must account for offscreen padding.** In `vfunc_paint_target`, set `contentOffset = textureSize − ceil(size + 0.75) × resourceScale` and `extent = size × resourceScale` (mirx `effectTextureUniforms`). The mask as copied from mirx `GlassSurface` assumes texture = actor and draws wrong corners.

Variant B: NO-GO. A `BACKGROUND` blur inside the mask's offscreen buffer paints nothing. Fallback F is not needed.

Known limits of A: the clone list is built when the picker opens, so windows created, restacked, shown or hidden afterwards are not reflected until the next open. `top_window_group` (menus, popups) is not in the blur. In the overview `window_group` is hidden, so the blur has no content (not tested).

### 5. Fallback if the spike fails
Fallback F (no live blur): the same pill, border, shadow and highlight, with a translucent tint in place of the blur: `background-color: rgba(20, 10, 30, 0.72)` plus the mirx top-to-bottom gradient (`rgba(255,255,255,0.12)` to `rgba(20,10,30,0.12)`). This keeps the look and costs no GPU, but the glass shows no refraction of content behind the picker. The `picker-translucency` setting then maps to the tint alpha, not blur brightness. The user decides whether F is acceptable before phase 2 continues.

### 6. Picker layout (phase 2)
- Panel: pill, `border-radius: 30px` scaled by `picker-scale`, `padding: 8px 10px`, `spacing: 4px`, border `1px solid rgba(255,255,255,0.30)`.
- Shadow: separate `St.Widget` with `box-shadow: 0 10px 26px 0 rgba(0,0,0,0.42)` behind the panel. Never combine the shadow with the gradient on the same actor (VIDRIO.md).
- Variants: each a round button, `42px` at scale 100, with the character (centred) and its index number (small label under it). Default CSS values are copied from mirx's button rules; sizes come from `computePickerMetrics`.
- Glass: `Shell.BlurEffect` with `radius = round(30 × displayScale)` and brightness `0.42 × picker-translucency / 80`. Tint and gradient are as in fallback F.
- Selected styles:
  - `glass` (new default): `rgba(255,255,255, picker-button-opacity / 100)` fill, `1px solid rgba(255,255,255,0.35)` border, white text.
  - `moji-gradient`: cyan-to-blue gradient, alpha 0.75 at the default button highlight.
  - `monochrome`: `#f6f5f4` fill with dark text (dark glass). Kept under the "keep unless redundant" rule; it is not redundant because its text is inverted. Candidate for removal in a later change.
  - `system-accent`: `-st-accent-color` at alpha 0.75 at the default button highlight, `-st-accent-fg-color` text.
- High contrast: no blur, opaque `#111111`, `2px solid #ffffff` border, selection as today.

**Revised 2026-12-21 after review in a real session** (supersedes the geometry in Decision 6): the picker felt cramped. Padding `12px 14px`, spacing `6px`, panel radius `26px`, buttons `44×58px` with radius `14px`, character and number centred as a pair with `4px` between them; all scaled by `picker-scale`.

**Revised again 2026-12-21 (design review, supersedes the geometry above):** padding `6px`, spacing `2px`, panel radius `22px`, buttons `46×60px` including a `2px` border, radius `16px`; letter `24px` and number `12px`, both weight 600; the selected button has a `rgba(255,255,255,0.72)` ring and, for `glass`, a top-to-bottom fill; glass brightness `0.27 × picker-translucency / 80`. mirx still uses `0.42`; porting it there is a follow-up.

**Liquid glass (2026-12-21, chosen by the user from three renders; supersedes brightness, blur and border above):** brightness `0.55 × picker-translucency / 80`, blur radius `12`, a faint `1px` bar border at alpha `0.24`, and the mask shader bends the backdrop within 20 px of the edge and boosts saturation by 1.7. White text contrast over white windows is lower than with `0.27`. mirx is unchanged; porting is a follow-up.

### 7. Settings (phase 3)
| Key | Type / range | Default | Change |
|---|---|---|---|
| `selection-style` | enum: `glass`, `moji-gradient`, `monochrome`, `system-accent` | `glass` | `glass` added and default changed. Explicit old values are kept. |
| `picker-scale` | i 75–150 | 100 | unchanged |
| `picker-translucency` | i 0–100 | 100 | new, UI "Glass translucency" |
| `picker-button-opacity` | i 0–100 | 15 | new, UI "Button highlight" |
| `picker-opacity` | i | — | removed |
| `selection-opacity` | i | — | removed |
| `languages`, `hold-delay-ms`, `show-panel-indicator` | — | unchanged | UI label of the switch becomes "Show icon in top bar" |

No migration: moji has no release or tag yet. GSettings ignores stored values of removed keys, and an explicit `selection-style` stays valid.

### 8. Preferences (phase 3)
Page order follows mirx: **General** (hold delay, "Show icon in top bar"), **Appearance** (group "Picker Appearance": selection style toggle, popup size, glass translucency, button highlight; group "Preview"), **Languages**.

The preview follows mirx: a read-only `Gtk.DrawingArea` in the preferences process, drawing a synthetic smooth wallpaper with one picker bar and the sample variants. It is redrawn when the relevant keys change. Cairo cannot blur, so the preview uses the tint of fallback F with the brightness mapping; it approximates the shell, not an exact match.

### 9. Panel menu and README (phase 4)
The panel menu mirrors mirx: the icon, then a `Preferences` action (`menu.addAction`). The disabled title item and separator go away. The `show-panel-indicator` key stays, so existing values carry over.

README follows mirx's section order (features, installation, usage, preferences, known limits, development, testing, how it was built, license) and adds a short "Part of the devidence suite" section that links to mirx. The reciprocal link in mirx's README is a separate change in that repository.

### 10. Testing
Node tests (`npm test`): resolvers for `picker-translucency`, `picker-button-opacity`, the four `selection-style` values and their fallbacks; the glass brightness mapping; metrics for the 42 px button; a schema test for keys and defaults; a test that no `Mirx` GType name exists. Shader validation: `npm run glsl` checks `RoundedMask` if mirx's `scripts/glsl-check.js` can be copied without its mirx-specific shaders.

Node tests do not prove graphical correctness. The spike and the appearance checks are manual, in `tests/MANUAL.md`.

## Risks / Trade-offs

- [Per-actor clones re-render every visible window per frame] → gate 5 passed with one window; many windows are not tested.
- [Removing `selection-opacity` loses a control for the gradient and accent styles] → `picker-button-opacity` drives all four styles (user decision, 2026-12-21).
- [Four selection styles] → `monochrome` is kept for now and listed as a candidate for removal.

## Open questions

1. Resolved 2026-12-21: `picker-button-opacity` drives the highlight in all four styles. Alpha at 0 / 28 / 100: glass 0 / 0.28 / 1, gradient and accent 0.15 / 0.75 / 1, monochrome 0.15 / 1 / 1.
2. Remove `monochrome`? Kept by default.
3. Index number placement inside the 42 px button (below the character as proposed).
