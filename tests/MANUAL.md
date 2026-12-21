# Manual verification

Target: GNOME Shell 50 on Wayland. Record the Shell version, distribution, session type, and tested applications (for example GTK4 text editor, VTE terminal, native Wayland Firefox) when executing each check.

None of the runtime graphical or keyboard behaviours below have been verified locally. Every check remains **Pending** until executed on a live GNOME Shell 50 Wayland session.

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

Every scenario from `openspec/changes/add-accent-input-prototype/specs/accent-input/spec.md`:

| Requirement                                   | Scenario                                      | Expected Result                                                                                                                                                                        | Status  |
| --------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Quick taps type normally                      | Tap                                           | Press and release `a` within 500 ms: exactly one `a` is inserted and no picker appears                                                                                                 | Pending |
| Quick taps type normally                      | Rapid rollover typing                         | Press `n`, then `o` before releasing `n`: the text reads `no`                                                                                                                          | Pending |
| Quick taps type normally                      | Unsupported key                               | Press or hold a key without variants (e.g. `b`): behaves as without the extension, including auto-repeat                                                                               | Pending |
| Holding opens the picker                      | Hold lowercase                                | Hold `u` for 500 ms: picker offers `ú` and `ü`, no repeated `u` is inserted, and picker stays open after release                                                                       | Pending |
| Holding opens the picker                      | Uppercase                                     | Hold `N` with Shift or Caps Lock: picker offers `Ñ`                                                                                                                                    | Pending |
| Holding opens the picker                      | Punctuation                                   | Hold `?` or `!`: picker offers `¿` or `¡` respectively                                                                                                                                 | Pending |
| Selection and cancellation                    | Number selection                              | With the picker for `e` open, press `1`: `é` is inserted, picker closes, and no `1` is typed                                                                                           | Pending |
| Selection and cancellation                    | Arrow navigation and Enter/Space confirmation | With the picker for `u` open, move with Left/Right and confirm with Enter or Space: selected variant is inserted, picker closes, and control keys are consumed                         | Pending |
| Selection and cancellation                    | Escape                                        | With the picker open, press Escape: the plain character is inserted and the picker closes                                                                                              | Pending |
| Selection and cancellation                    | Typing continues                              | With the picker open, press any other key: the plain character is inserted, the picker closes, and that key is processed normally                                                      | Pending |
| Shortcuts and input methods are preserved     | Shortcut                                      | Hold `Ctrl+A`: the application receives the shortcut unchanged                                                                                                                         | Pending |
| Shortcuts and input methods are preserved     | Composing input method                        | Switch active input source to an input method engine (non-`xkb`): the extension intercepts nothing                                                                                     | Pending |
| Shortcuts and input methods are preserved     | Character produced with AltGr                 | Press AltGr to produce a character without variants: it is typed normally                                                                                                              | Pending |
| Shortcuts and input methods are preserved     | Active preedit composition                    | Use dead keys (e.g. Spanish `´` + `a`), Compose key, or `Ctrl+Shift+U`: produces `á` (or the composed sequence) via IBus without Moji intercepting `a`                                 | Pending |
| Sensitive and unfocused contexts are bypassed | Password field                                | Hold `a` in a password field or a field with hidden-text/sensitive hints: behaves as without the extension (PIN fields are only bypassed when they set hidden-text or sensitive hints) | Pending |
| Sensitive and unfocused contexts are bypassed | Unfocused and locked session                  | Hold `a` with no focused text field and on the lock screen: nothing is intercepted and extension is disabled on lock                                                                   | Pending |
| Focus loss discards the session               | Window switch                                 | Move focus to another window while the picker is open: picker closes and no character is inserted anywhere                                                                             | Pending |
| Focus loss discards the session               | Application reset                             | Trigger an app reset while a key is pending (e.g. fast typing `ba`) vs while the picker is open: pending `a` is kept and commits on release; open picker closes without inserting text | Pending |
| Privacy and cleanup                           | Disable while open                            | Disable the extension while the picker is open: picker disappears and typing behaves as before the extension was enabled                                                               | Pending |

## Platform, UI, and Lifecycle Checks

| Check                                                                                                                                                  | Status  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Install the generated extension package on GNOME 50                                                                                                    | Pending |
| Enable and disable repeatedly without Shell errors or warnings in `journalctl`                                                                         | Pending |
| Verify key consumption, `Main.inputMethod.commit()`, password bypass, dead-key/preedit bypass, and fast-typing app resets on GNOME 50 (task 2.2 spike) | Pending |
| Shift+number: open picker on US layout, hold Shift+1 (variant selected, no new session); check AZERTY-like and `Ctrl+1` pass-through                   | Pending |
| After committing a character, typing the next one quickly is not lost due to a client input method reset (test in GTK, VTE, Firefox)                   | Pending |
| Picker appears near the text cursor, clamped to the active monitor (including multi-monitor and near screen edges)                                     | Pending |
| Picker falls back to the bottom centre of the primary monitor when no cursor rectangle is reported                                                     | Pending |
| Picker never steals keyboard focus or blocks pointer input (non-reactive top chrome)                                                                   | Pending |
| Confirm no typed characters or key codes appear in `journalctl` output                                                                                 | Pending |
| Verify unsupported applications (XWayland, Electron without Wayland IME) keep normal typing without errors                                             | Pending |

Record tested environment details, failures, and unsupported application paths below when executed.
