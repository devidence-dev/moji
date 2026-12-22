# Headless e2e check (GNOME Shell)

Headless GNOME Shell check for moji. Runs only on the Ubuntu test laptop (LPX1), over SSH. Never in the user's real session.

## What it checks

Tap, rollover (including `u`/`b` and `b`/`u` overlapping keys, and a final `u`/`b` rollover check after stopping IBus), slow IBus checks (answers 200 ms late, one answer lost, and a dead key while IBus is frozen), a shell stutter check (four taps handled at once all arrive), hold+digit, arrows+Enter, Esc, Shift, Ctrl (no insert), a dead-key check (dead acute then `a` gives `á`, on the `us+intl` layout), terminal and password bypass (hold repeats, no picker), a popup fade check (Esc, then the picker reopens mid-fade: it must end hidden and navigable), a pill check (after hold u and right, the pill's on-screen centre equals the highlighted item's centre), a pill bounds check (quick back-and-forth moves at both ends never push it past the bar's border, on any frame), a glass tone check (the picker is light glass over a white page and dark glass over a dark one, with linear filtering on its blur mask so a grid does not shimmer at whole display scales), a shader check (the shell log has no GLSL compile error), and a control run with the extension off. The fade, pill, tone and IBus checks read or update shell state through `org.gnome.Shell` Eval, so the test shell runs with `--unsafe-mode`.

## How to run

1. Unzip the dist zip into `/tmp/moji-test/ext/` on LPX1.
2. In `/tmp/moji-test/ext/`, run `glib-compile-schemas schemas` (what `gnome-extensions install` does).
3. Copy `app.py`, `driver.py`, `run.sh` to `/tmp/moji-test/`.
4. `cd /tmp/moji-test && ./run.sh off` (control), then `./run.sh on`.

Expected output of `on`: `SUMMARY 27 / 27`. The `on` run (no languages) uses the `us+intl` layout, so the apostrophe key is dead; the `off` and `on es` runs use `us`.

Languages run: `./run.sh on es` sets `languages` to `['es']` and checks the Spanish accents (hold a → á, hold u → ú, hold n → ñ). Expected: `SUMMARY 4 / 4`. The setting is written with `gsettings` into the isolated keyfile backend only (`GSETTINGS_BACKEND=keyfile`, schemas from `$T/env/...`); the user's real dconf is not touched. Comma-separated values are allowed (e.g. `./run.sh on es,pt`).

Cleanup: `rm -rf /tmp/moji-test`

## Limits

No picker position or visuals. Those need the manual checks in `tests/MANUAL.md`.
