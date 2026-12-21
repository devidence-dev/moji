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

### System appearance
Read the colour scheme, high-contrast and accent colour from the Shell's settings and CSS accent support, and switch a style class when the picker opens. Exact GNOME 50 property names must be checked against its source and typelibs.

## Risks / Trade-offs

- [Blur may not clip to rounded corners] → check first; if it shows, use a smaller radius or a mask.
- [Blur costs GPU] → it exists only while the picker is visible.
- [Light background lowers contrast] → tint strong enough to read; check on light and dark wallpapers.
- [Application reports a wrong rectangle] → it cannot be detected reliably; record it as a known limit.
