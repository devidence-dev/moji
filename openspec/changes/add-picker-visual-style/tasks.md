# Tasks

## 1. Placement

- [ ] 1.1 (GNOME session, user) Log cursor rectangle and picker position in Telegram, a terminal, Firefox and a text editor; verify each application's values are recorded in `tests/MANUAL.md` and the temporary log is removed.
- [ ] 1.2 Move placement maths to `src/core/placement.js` with tests for above, below, side edges, second monitor, window fallback and no window; verify with `npm test`.
- [ ] 1.3 Use it from `src/ui/picker.js`, pass the focused window frame and handle the rectangles found in 1.1; verify `npm test` and `npm run check`.
- [ ] 1.4 Update `README.md` known limits and `tests/MANUAL.md` placement checks; verify by review.

## 2. Glass appearance

- [ ] 2.1 Check `Shell.BlurEffect`, colour scheme, high-contrast and accent APIs against GNOME Shell 50 sources; verify by recording the confirmed names and the rounded-corner behaviour in `design.md`.
- [ ] 2.2 Add the blur and remove it on destroy in `src/ui/picker.js`; verify `npm run check` and no errors after enable/disable in a GNOME session.
- [ ] 2.3 Add light, dark and high-contrast styles with the accent colour in `stylesheet.css`; verify `npm run lint`.
- [ ] 2.4 (GNOME session, user) Check readability and corners in light, dark and high contrast, and that clicks pass through; record in `tests/MANUAL.md`.

## 3. Integration validation

- [ ] 3.1 Run `npm test`, `npm run check`, `npm run lint` and `npm run pack`; verify all pass.
- [ ] 3.2 (GNOME session, user) Run the placement and appearance checks in `tests/MANUAL.md`.
