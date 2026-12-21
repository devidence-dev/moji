# Manual verification

Target: GNOME Shell 50 on Wayland. Record the Shell version, distribution, session type, and tested applications (for example GTK4 text editor, VTE terminal, native Wayland Firefox) when executing each check.

Some keyboard behaviours were checked with injected keys in a headless GNOME Shell (see [Test runs](#test-runs)). Nothing graphical has been verified. **Partial** means only the part named was checked; **Pending** means not executed.

## Packing and Installing on GNOME 50

1. Build the extension archive (requires `zip` or `python3`):

   ```sh
   npm run pack
   ```

   This writes `dist/moji@devidence.dev.v0.0.0.shell-extension.zip`.
2. Install the package for the current user:

   ```sh
   gnome-extensions install --force dist/moji@devidence.dev.v0.0.0.shell-extension.zip
   ```
3. Start a GNOME Shell 50 Wayland session so the Shell discovers the newly installed extension:
   - Either log out and log back into GNOME 50 Wayland, or
   - Launch a nested development session on a supported system:

     ```sh
     dbus-run-session gnome-shell --devkit --wayland
     ```

4. Enable the extension and monitor Shell logs in another terminal:

   ```sh
   gnome-extensions enable moji@devidence.dev
   journalctl -f -o cat /usr/bin/gnome-shell
   ```
5. Refocus a text field after enabling before running input checks. Disable afterwards with:

   ```sh
   gnome-extensions disable moji@devidence.dev
   ```

## Unsupported Applications

Applications that do not use Wayland `text-input` / the GNOME Shell input method do not send key events to `InputMethod`:

- **XWayland applications**: normal typing works, accent picker does not activate.
- **Electron / Chromium apps without Wayland text-input enabled**: normal typing works, accent picker does not activate.
- **Games and raw-keyboard applications**: normal typing and raw key handling work, accent picker does not activate.
- **Held-key auto-repeat in text fields**: in supported text fields, holding a Spanish variant key (`a`, `e`, `i`, `o`, `u`, `n`, `?`, `!`) opens the picker rather than auto-repeating that letter.
- **PIN fields**: Mutter maps the Wayland `text-input` PIN purpose to `NORMAL` (`Clutter.InputContentPurpose` has no `PIN` member), so PIN fields are only bypassed when the application sets `HIDDEN_TEXT` or `SENSITIVE_DATA` hints.

Record which tested applications use the Shell input method versus which fall back to normal typing.

## Specification Scenarios (`accent-input`)

Every scenario from `openspec/specs/accent-input/spec.md`:

| Requirement                                   | Scenario                                      | Expected Result                                                                                                                                                                        | Status                                                                                |
| --------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Quick taps type normally                      | Tap                                           | Press and release `a` within 500 ms: exactly one `a` is inserted and no picker appears                                                                                                 | Pass (headless, text only)                                                            |
| Quick taps type normally                      | Rapid rollover typing                         | Press `n`, then `o` before releasing `n`: the text reads `no`                                                                                                                          | Pass (headless)                                                                       |
| Quick taps type normally                      | Unsupported key                               | Press or hold a key without variants (e.g. `b`): behaves as without the extension, including auto-repeat                                                                               | Pass (headless, `b` auto-repeats)                                                     |
| Holding opens the picker                      | Hold lowercase                                | Hold `u` for 500 ms: picker offers `ú` and `ü`, no repeated `u` is inserted, and picker stays open after release                                                                       | Pass (headless, text only; picker not seen)                                           |
| Holding opens the picker                      | Uppercase                                     | Hold `N` with Shift or Caps Lock: picker offers `Ñ`                                                                                                                                    | Partial: `Shift+N` passes; Caps Lock pending                                          |
| Holding opens the picker                      | Punctuation                                   | Hold `?` or `!`: picker offers `¿` or `¡` respectively                                                                                                                                 | Pass (headless)                                                                       |
| Selection and cancellation                    | Number selection                              | With the picker for `e` open, press `1`: `é` is inserted, picker closes, and no `1` is typed                                                                                           | Pass (headless, with `a`)                                                             |
| Selection and cancellation                    | Arrow navigation and Enter/Space confirmation | With the picker for `u` open, move with Left/Right and confirm with Enter or Space: selected variant is inserted, picker closes, and control keys are consumed                         | Pass (headless: Right + Enter, Left + Space)                                          |
| Selection and cancellation                    | Escape                                        | With the picker open, press Escape: the plain character is inserted and the picker closes                                                                                              | Pass (headless, with `n`)                                                             |
| Selection and cancellation                    | Typing continues                              | With the picker open, press any other key: the plain character is inserted, the picker closes, and that key is processed normally                                                      | Pass (headless)                                                                       |
| Shortcuts and input methods are preserved     | Shortcut                                      | Hold `Ctrl+A`: the application receives the shortcut unchanged                                                                                                                         | Pass (headless, held `Ctrl+A`)                                                        |
| Shortcuts and input methods are preserved     | Composing input method                        | Switch active input source to an input method engine (non-`xkb`): the extension intercepts nothing                                                                                     | Pending                                                                               |
| Shortcuts and input methods are preserved     | Character produced with AltGr                 | Press AltGr to produce a character without variants: it is typed normally                                                                                                              | Pass (headless, `ß`)                                                                  |
| Shortcuts and input methods are preserved     | Active preedit composition                    | Use dead keys (e.g. Spanish `´` + `a`), Compose key, or `Ctrl+Shift+U`: produces `á` (or the composed sequence) via IBus without Moji intercepting `a`                                 | Pass (headless: dead keys, Compose, `Ctrl+Shift+U`)                                   |
| Sensitive and unfocused contexts are bypassed | Password field                                | Hold `a` in a password field or a field with hidden-text/sensitive hints: behaves as without the extension (PIN fields are only bypassed when they set hidden-text or sensitive hints) | Pass (headless, GTK4 `PasswordEntry`)                                                 |
| Sensitive and unfocused contexts are bypassed | Unfocused and locked session                  | Hold `a` with no focused text field and on the lock screen: nothing is intercepted and extension is disabled on lock                                                                   | Pending                                                                               |
| Focus loss discards the session               | Window switch                                 | Move focus to another window while the picker is open: picker closes and no character is inserted anywhere                                                                             | Pass (headless, two windows of the test app)                                          |
| Focus loss discards the session               | Application reset                             | Trigger an app reset while a key is pending (e.g. fast typing `ba`) vs while the picker is open: pending `a` is kept and commits on release; open picker closes without inserting text | Partial: 60 fast `ba` lost nothing (reset not confirmed to fire); open picker pending |
| Privacy and cleanup                           | Disable while open                            | Disable the extension while the picker is open: picker disappears and typing behaves as before the extension was enabled                                                               | Pass (headless, text only)                                                            |

## Platform, UI, and Lifecycle Checks

| Check                                                                                                                                                  | Status                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Install the generated extension package on GNOME 50                                                                                                    | Pass (Ubuntu laptop, 2026-12-21)                                   |
| Enable and disable repeatedly without Shell errors or warnings in `journalctl`                                                                         | Pass (headless, 6 cycles, no JS errors)                            |
| Verify key consumption, `Main.inputMethod.commit()`, password bypass, dead-key/preedit bypass, and fast-typing app resets on GNOME 50 (task 2.2 spike) | Partial: all pass except a forced app reset while a key is pending |
| Shift+number: open picker on US layout, hold Shift+1 (variant selected, no new session); check AZERTY-like and `Ctrl+1` pass-through                   | Partial: US `Shift+1` passes; AZERTY and `Ctrl+1` pending          |
| After committing a character, typing the next one quickly is not lost due to a client input method reset (test in GTK, VTE, Firefox)                   | Partial: GTK4 passes; VTE and Firefox pending                      |
| Picker appears near the text cursor, clamped to the active monitor (including multi-monitor and near screen edges)                                     | Pending                                                            |
| Picker falls back to the bottom centre of the primary monitor when no cursor rectangle is reported                                                     | Pending                                                            |
| Picker never steals keyboard focus or blocks pointer input (non-reactive top chrome)                                                                   | Pending                                                            |
| Confirm no typed characters or key codes appear in `journalctl` output                                                                                 | Pending                                                            |
| Verify unsupported applications (XWayland, Electron without Wayland IME) keep normal typing without errors                                             | Pending                                                            |

Record tested environment details, failures, and unsupported application paths below when executed.

## Test runs

### 2026-12-21: headless key injection

- Environment: Ubuntu 26.04.1 LTS, GNOME Shell 50.1, IBus 1.5.34-rc2, isolated `gnome-shell --headless` with its own D-Bus session and configuration, layout `us+intl`.
- Method: keys injected through `org.gnome.Mutter.RemoteDesktop` into a GTK4 `Entry` and `PasswordEntry`; results read from the field text. Extension files were copied into the isolated profile, not installed from the package. The test scripts were temporary and are not in the repository.
- Commit `6bcd11d`: 15 of 15 cases passed, including 20 repetitions each of fast `ba` and `at` with 0, 5 and 20 ms gaps. No Moji or JavaScript errors in the Shell log.
- Previous commit `42d2e13`: dead `´` + `a` gave `a`, `´` + `e` gave `e`, and `Ctrl+Shift+U` `e1` did not give `á`. Fast typing lost no letters, so the reset problem was not reproduced.

### 2026-12-21: live session, manual

- Environment: same laptop, commit `6bcd11d` installed from the package in the user's GNOME Shell 50.1 Wayland session, layout `us`.
- Application: a Telegram chat.
- Result: holding `n` and `o` showed the picker, and `ñ` and `ó` were inserted correctly. Picker position, focus changes and fast typing were not specifically checked.

### 2026-12-21: headless key injection, second run

- Environment and method: as in the first headless run, commit `6bcd11d`. Compose was mapped to the Menu key with layout `us`.
- Passed: `Shift+N`, `?`, `!`, `Shift+1` with the picker open, Left + Space, typing another key with the picker open, held `Ctrl+A`, AltGr, auto-repeat of an unsupported key, switching window with the picker open, disabling with the picker open, 6 enable/disable cycles, Compose `'` + `a`/`e`. No JavaScript errors.
- Not confirmed: an application reset without focus loss while a key is pending. Changing the text from the application sent no reset. An injected mouse click sent a reset followed by a focus loss, also removing focus without Moji, so the pending letter was correctly discarded.
- Not run: a non-`xkb` input source (no such IBus engine is installed).
