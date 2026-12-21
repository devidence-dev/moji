# Tasks

## 1. Core

- [x] 1.1 Add `src/core/characters.js` with the Spanish variants and uppercase forms; verify with `npm test`.
- [x] 1.2 Add `src/core/holdSession.js` with tests for tap, rollover, hold, selection, Escape, other key, consumed releases, repeats, focus loss and reset; verify with `npm test`.

## 2. Input adapter

- [x] 2.1 Add `src/platform/inputMethodHook.js` (override, eligibility, commit, cursor rectangle, full restore); put pure eligibility logic where `npm test` covers it; verify `npm test` and `npm run check`.
- [x] 2.2 (GNOME session) Verify key consumption, commit, password bypass, dead-key / Compose / `Ctrl+Shift+U` preedit composition bypass, and fast-typing application resets on GNOME 50; record results in `tests/MANUAL.md`.
  - 2026-12-21, headless GNOME Shell 50.1: key consumption, commit, password bypass, dead-key and `Ctrl+Shift+U` bypass and fast typing passed. Compose passed in a second run. An application reset without focus loss while a key is pending could not be provoked; accepted by the user, covered by unit tests only.

## 3. Picker and integration

- [x] 3.1 Add `src/ui/picker.js` and picker styles in `stylesheet.css`; verify `npm run check`.
- [x] 3.2 Add `src/application/accentController.js` and wire it in `extension.js` enable/disable, with timer and cleanup tests where Node can run them; verify `npm test`.
- [x] 3.3 Update `README.md`, `docs/architecture.md` and `tests/MANUAL.md` (every spec scenario as a pending check, unsupported applications); verify by review.

## 4. Integration validation

- [x] 4.1 Run `npm test`, `npm run check`, `npm run lint` and `npm run pack`; confirm the archive contains `src/`.
  - 2026-12-21, commit `6bcd11d`: 51 tests, check, lint and pack passed; the archive contains `src/`.
- [ ] 4.2 (GNOME session, user) Run the manual checks in `tests/MANUAL.md`.
