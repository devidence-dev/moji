# Architecture

Moji follows the project organization used by Mirx.

- `extension.js` owns the GNOME Shell lifecycle and composes components.
- `prefs.js` defines native GTK4/Libadwaita preferences.
- `src/core/` contains platform-independent character mappings and selection state.
- `src/application/` coordinates accent input sessions.
- `src/platform/` adapts GNOME input methods, settings and platform services.
- `src/ui/` owns the native Shell picker presentation.
- `schemas/` contains GSettings schemas.
- `scripts/` and `tests/` support Node.js validation and reproducible packaging.
- `openspec/` tracks proposed changes and durable behavior requirements.

The input path is the first technical unknown. Investigate GNOME Shell 50's input method, validate key delivery and Unicode insertion on a real Wayland session, and document the limits before expanding the picker.
