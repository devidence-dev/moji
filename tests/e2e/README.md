# Headless e2e check (GNOME Shell)

Headless GNOME Shell check for moji. Runs only on the Ubuntu test laptop (LPX1), over SSH. Never in the user's real session.

## What it checks

Tap, rollover, hold+digit, arrows+Enter, Esc, Shift, Ctrl (no insert), terminal and password bypass (hold repeats, no picker), and a control run with the extension off.

## How to run

1. Unzip the dist zip into `/tmp/moji-test/ext/` on LPX1.
2. In `/tmp/moji-test/ext/`, run `glib-compile-schemas schemas` (what `gnome-extensions install` does).
3. Copy `app.py`, `driver.py`, `run.sh` to `/tmp/moji-test/`.
4. `cd /tmp/moji-test && ./run.sh off` (control), then `./run.sh on`.

Expected output of `on`: `SUMMARY 12 / 12`.

Cleanup: `rm -rf /tmp/moji-test`

## Limits

No picker position or visuals. Those need the manual checks in `tests/MANUAL.md`.
