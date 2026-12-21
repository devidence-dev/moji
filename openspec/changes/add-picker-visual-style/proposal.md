# Proposal

## Why

The picker is the only visible part of Moji. A user saw it far from the text being typed (near the screen centre, probably in a Telegram chat), and its flat dark box ignores the system appearance. It should sit at the text cursor, as on macOS, and look like frosted "liquid" glass.

## What Changes

- Existing: the picker goes above the reported text cursor (below if there is no room) and falls back to the bottom centre of the primary monitor. GTK4 on GNOME 50.1 was observed to work.
- New: diagnose what failing applications report, and keep the picker next to the text there.
- New: when an application reports no usable cursor position, place the picker inside the focused window instead of on the primary monitor.
- Existing: one fixed dark style.
- New: translucent, blurred glass that follows the system light/dark style and accent colour.
- New: an opaque style when high contrast is enabled.

Out of scope: preferences window, panel icon and menu, custom themes, logo and icon artwork, light refraction effects.

## Capabilities

### New Capabilities

- `picker-appearance`: where the accent picker appears and how it looks.

### Modified Capabilities

None. Key handling in `accent-input` does not change.

## Impact

`src/ui/picker.js`, `stylesheet.css`, new placement logic under `src/core/` with tests, `tests/MANUAL.md` and `README.md`. No new dependencies.
