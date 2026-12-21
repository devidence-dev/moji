# Design

## Context

`src/ui/picker.js` holds both placement maths and the `St` actors; `stylesheet.css` holds one dark style. The cursor rectangle comes from the input method (`vfunc_set_cursor_location`) and is cleared on focus loss. In a headless GNOME Shell 50.1 test a GTK4 entry reported a correct stage rectangle and the picker was placed next to it. The Telegram report is unexplained.

## Goals / Non-Goals

**Goals:** testable placement, a glass look with native Shell facilities.

**Non-Goals:** custom shaders, settings, themes, panel UI.

## Decisions

### Diagnose before fixing
Temporarily log only cursor rectangles and picker coordinates (never text) in the affected applications, then handle what is seen: no rectangle, an empty one, or one covering the whole field. Removing the log is part of the task. Alternative: guess and add heuristics blindly.

### Placement in `src/core/`
Move the pure maths (choose monitor, above or below, clamp, fallback) out of the picker and test it with Node. Inputs: cursor rectangle, focused window frame, monitors, picker size. The focused window comes from `global.display.focus_window`.
Alternative for a better position: accessibility APIs (AT-SPI); rejected, it exposes text content and depends on the application.

### Glass with `Shell.BlurEffect`
`St` CSS has no backdrop filter. Add a background-mode blur to the picker plus a translucent tint, a thin light border and a soft shadow. Alternatives: translucency only (not glass); a GLSL refraction shader (closer to macOS, much more code and GPU cost; can follow later).

Verified API (checked against `Shell-18.typelib`, `St-18.typelib`, and `libshell-18.so` on GNOME Shell 50.1 / Ubuntu 26.04.1 LTS):
- Import `Shell` from `gi://Shell`.
- Construct `new Shell.BlurEffect({ mode: Shell.BlurMode.BACKGROUND, radius, brightness })`.
  - `Shell.BlurMode`: `ACTOR = 0`, `BACKGROUND = 1` (use `BACKGROUND` to blur pixels behind the picker).
  - `radius` (`gint`, default `0`): replaced `sigma` in GNOME Shell 46. Scale by `St.ThemeContext.get_for_stage(global.stage).scale_factor` (matching GNOME Shell 50.1 `unlockDialog.js`). Do not pass `sigma`.
  - `brightness` (`gfloat`, default `1.0`): `1.0` leaves backdrop brightness unmodified.
- Manage lifecycle with `Clutter.Actor` methods `add_effect_with_name(name, effect)` / `remove_effect_by_name(name)`, adding the effect only while the picker is visible (and not in high contrast) and removing it on hide and destroy/disable.
- Rounded-corner behaviour: upstream `Shell.BlurEffect` renders a rectangular blur region and does not natively clip to CSS `border-radius`, which visibly bled outside `border-radius: 12px` corners in GNOME Shell 50.1 screenshots. Fixed by wrapping the picker in a `Clutter.BinLayout` container with an inset `.moji-picker-backdrop` child (`margin: 3px`) holding `Shell.BlurEffect` underneath `.moji-picker` (`border-radius: 10px`, where `10 * (1 - 1/sqrt(2)) ≈ 2.93px < 3px`); confirmed at 400% magnification on GNOME Shell 50.1 with zero rectangular blur bleed outside the rounded corners.

### System appearance
Read the colour scheme, high-contrast and accent colour from the Shell's settings and CSS accent support, and switch a style class when the picker opens.

Verified API (checked against `St-18.typelib`, `libshell-18.so`, and `gnome-shell-theme.gresource` on GNOME Shell 50.1):
- Singleton: `import St from 'gi://St';` then `const stSettings = St.Settings.get();`.
- Colour scheme: `stSettings.color_scheme` (`St.SystemColorScheme`: `DEFAULT = 0`, `PREFER_DARK = 1`, `PREFER_LIGHT = 2`). Underlying GSettings key: `org.gnome.desktop.interface` `color-scheme` (`'default'`, `'prefer-dark'`, `'prefer-light'`).
  - Do **not** use `Main.getStyleVariant()` to decide light vs dark for the picker: GNOME Shell's `sessionMode.colorScheme` is `'prefer-dark'`, which maps `St.SystemColorScheme.DEFAULT` (GNOME Settings' Light/Default appearance) to `'dark'`. Treat `PREFER_DARK` as dark and `DEFAULT` / `PREFER_LIGHT` as light.
- High contrast: `stSettings.high_contrast` (`gboolean`, `notify::high-contrast`), checked before light/dark. Underlying GSettings key: `org.gnome.desktop.a11y.interface` `high-contrast`.
- Accent colour: GNOME Shell 50.1's `gnome-shell-dark.css`, `gnome-shell-light.css`, and `gnome-shell-high-contrast.css` confirm direct CSS support for `-st-accent-color`, `-st-accent-fg-color`, and colour functions `st-transparentize()`, `st-mix()`, `st-lighten()`, and `st-darken()`. Programmatically, `stSettings.accent_color` returns a `St.SystemAccentColor` enum (`BLUE`, `TEAL`, `GREEN`, `YELLOW`, `ORANGE`, `RED`, `PINK`, `PURPLE`, `SLATE`, plus Ubuntu's `BROWN`), so using CSS `-st-accent-color` / `-st-accent-fg-color` avoids distro-specific enum mappings.

## Risks / Trade-offs

- [Blur does not clip to rounded corners] → upstream `Shell.BlurEffect` is rectangular and ignores CSS `border-radius`; check visually in task 2.4 and use a smaller radius or a mask if bleeding is visible.
- [Blur costs GPU] → it exists only while the picker is visible.
- [Light background lowers contrast] → tint strong enough to read; check on light and dark wallpapers.
- [Application reports a wrong rectangle] → it cannot be detected reliably; record it as a known limit.
