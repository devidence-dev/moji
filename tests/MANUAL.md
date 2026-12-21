# Manual verification

Target: GNOME Shell 50 on Wayland. Record the Shell version, distribution, session type, and tested applications (for example GTK4 text editor, VTE terminal, native Wayland Firefox) when executing each check.

Some keyboard behaviours were checked with injected keys in a headless GNOME Shell (see [Test runs](#test-runs)). Nothing graphical has been verified. **Partial** means only the part named was checked; **Pending** means not executed.

## Packing and Installing on GNOME 50

1. Build the extension archive (requires `glib-compile-schemas` to compile the GSettings schema, and either `zip` or `python3`):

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

## Specification Scenarios (`panel-and-preferences`)

Every scenario from `openspec/changes/add-panel-and-preferences/specs/panel-and-preferences/spec.md`:

| Requirement                        | Scenario                         | Expected Result                                                                                                                                                                                                                                                                   | Status                                                                                                      |
| ---------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Top-bar panel indicator            | Enable and disable               | Enable the extension: the symbolic Moji icon appears in the top bar. Disable it: the icon and its menu are removed cleanly with no Shell errors                                                                                                                                   | Pass (headless GNOME 50.1: icon screenshot verified, 3 enable/disable cycles, 0 JS errors)                  |
| Top-bar panel indicator            | Open preferences from menu       | Click the Moji top-bar icon and select Preferences: the Moji preferences window opens                                                                                                                                                                                             | Pass (headless GNOME 50.1: Preferences menu activates `org.gnome.Shell.Extensions` `Adw.PreferencesWindow`) |
| Top-bar panel indicator            | Privacy and non-interference     | Type normally or hold a key: the panel indicator never takes keyboard focus, intercepts typing, or displays typed text                                                                                                                                                            | Pass (headless GNOME 50.1: GTK4 typing/hold unaffected while indicator is active)                           |
| Preferences window and persistence | Change selection highlight style | Select `Moji gradient`, `Monochrome (Black / White)`, or `GNOME accent colour` in Preferences: setting persists in GSettings after reopening or restarting                                                                                                                        | Pass (headless + live GNOME 50.1 session verified by user)                                                  |
| Preferences window and persistence | Default value                    | Install the extension with no prior user configuration: `selection-style` defaults to `moji-gradient`, `languages` defaults to `[]` (follows system locale)                                                                                                                       | Pass (headless GNOME 50.1: `gsettings get` returns `'moji-gradient'` on fresh profile; `languages` pending) |
| Preferences window and persistence | Toggle preferred languages       | Toggle switches in the `Languages` group (`Español`, `Français`, `Deutsch`, `Português`, `Italiano`, `Català`): `languages` persists in GSettings, the first variant in the picker updates live without restarting, and turning all switches off (`[]`) follows the system locale | Pending                                                                                                     |

## Specification Scenarios (`picker-appearance`)

Every scenario from `openspec/changes/add-panel-and-preferences/specs/picker-appearance/spec.md` (including unchanged requirements from `openspec/changes/add-picker-visual-style/specs/picker-appearance/spec.md`):

| Requirement                            | Scenario                              | Expected Result                                                                                                                                             | Status                                                                                                                                                     |
| -------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Picker appears at the text cursor      | Room above                            | Open the picker with free space above the cursor: appears above the cursor, horizontally centred on it                                                      | Pass (headless GNOME 50.1: Text Editor, Firefox URL bar, GTK4 test app)                                                                                    |
| Picker appears at the text cursor      | Top edge                              | Open the picker with the cursor at the top of a monitor: appears below the cursor without covering it                                                       | Pass (headless GNOME 50.1: Shell search bar near top edge)                                                                                                 |
| Picker appears at the text cursor      | Side edge and second monitor          | Open the picker with the cursor near a side edge of any monitor: stays fully visible on that monitor                                                        | Pending                                                                                                                                                    |
| Fallback stays with the focused window | Application without cursor position   | Hold `a` in an application reporting no usable cursor position: picker appears inside that application's window (primary monitor only if unfocused)         | Pending (unit-tested in Node; live app check pending)                                                                                                      |
| Fallback stays with the focused window | Position left over from another field | Move focus to another field that has not reported a position: the previous field's position is not used                                                     | Pending                                                                                                                                                    |
| Glass appearance follows the system    | Dark style                            | With the system dark style active: picker is dark frosted glass with light characters                                                                       | Pass (headless GNOME 50.1 screenshot, `prefer-dark`)                                                                                                       |
| Glass appearance follows the system    | Light style                           | With the system light style active: picker is light frosted glass with dark characters                                                                      | Pass (headless GNOME 50.1 screenshot, `default`)                                                                                                           |
| Glass appearance follows the system    | Moji gradient highlight (default)     | With `selection-style` set to `moji-gradient`: selected variant is highlighted with Moji's cyan-to-blue gradient and high-contrast light text               | Pass (headless GNOME 50.1 screenshots in dark, light, and high-contrast: `#13d9e5` -> `#164fef`, `#ffffff` text)                                           |
| Glass appearance follows the system    | Monochrome highlight                  | With `selection-style` set to `monochrome`: selected variant uses a dark fill with light text in light style, and a light fill with dark text in dark style | Pass (headless GNOME 50.1 screenshots: `#f6f5f4`/`#1c1c1e` in dark, `#1c1c1e`/`#f6f5f4` in light, `#ffffff`/`#111111` in high contrast)                    |
| Glass appearance follows the system    | System accent highlight               | With `selection-style` set to `system-accent`: selected variant is highlighted with GNOME's system accent colour                                            | Pass (headless GNOME 50.1 screenshots: `orange` in dark/HC, `blue` in light, `#ffffff` text)                                                               |
| Glass appearance follows the system    | Appearance changes while running      | Change the system style, system accent colour, or Moji's `selection-style` setting: the next picker uses the new values without restarting                  | Pass (headless GNOME 50.1: all 9 combinations of dark/light/high-contrast x `moji-gradient`/`monochrome`/`system-accent` switched live without restarting) |
| Glass appearance follows the system    | High contrast                         | Enable high contrast: picker is opaque with a solid border and keeps the selected variant clearly readable across all selection styles                      | Pass (headless GNOME 50.1 screenshots: opaque `#111111` + 2 px `#ffffff` border verified across `moji-gradient`, `monochrome`, and `system-accent`)        |
| Appearance never affects input         | Pointer and keyboard                  | While the picker is visible: it takes no keyboard focus and clicks pass through to what is underneath                                                       | Pass (headless GNOME 50.1: `reactive=false`, `canFocus=false`, `Clutter.PickMode.REACTIVE` picks underlying `MetaSurfaceActorWayland`)                     |
| Appearance never affects input         | Disable while open                    | Disable the extension with the picker open: the picker and its blur disappear                                                                               | Pass (headless GNOME 50.1: picker removed, 4 enable/disable cycles, 0 JS errors)                                                                           |

## Platform, UI, and Lifecycle Checks

| Check                                                                                                                                                                 | Status                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Install the generated extension package on GNOME 50                                                                                                                   | Pass (Ubuntu laptop, 2026-12-21)                                                                                                    |
| Enable and disable repeatedly without Shell errors or warnings in `journalctl`                                                                                        | Pass (headless, 6 cycles, no JS errors)                                                                                             |
| Verify key consumption, `Main.inputMethod.commit()`, password bypass, dead-key/preedit bypass, and fast-typing app resets on GNOME 50 (task 2.2 spike)                | Partial: all pass except a forced app reset while a key is pending                                                                  |
| Shift+number: open picker on US layout, hold Shift+1 (variant selected, no new session); check AZERTY-like and `Ctrl+1` pass-through                                  | Partial: US `Shift+1` passes; AZERTY and `Ctrl+1` pending                                                                           |
| After committing a character, typing the next one quickly is not lost due to a client input method reset (test in GTK, VTE, Firefox)                                  | Partial: GTK4 passes; VTE and Firefox pending                                                                                       |
| Picker appears near the text cursor, clamped to the active monitor (including multi-monitor and near screen edges)                                                    | Pending                                                                                                                             |
| Picker falls back to the bottom centre of the focused window when no usable cursor rectangle is reported, and to the primary monitor only when no window is focused   | Pending                                                                                                                             |
| Frosted glass appearance remains readable over light and dark wallpapers and windows in both dark and light system styles                                             | Pass (live GNOME 50.1 session + headless striped GTK4 backdrop)                                                                     |
| Rounded corners and backdrop blur render cleanly without noticeable blur bleeding outside the border radius                                                           | Pass (live GNOME 50.1 session + headless verified at 400% magnification with inset `.moji-picker-backdrop` + `border-radius: 10px`) |
| Selection highlight follows the system accent colour, and high contrast switches to an opaque surface with a solid border (including live changes without restarting) | Pass (live GNOME 50.1 session with Ubuntu `orange` accent + headless `orange`, `blue`, `purple`, and high contrast switched live)   |
| Picker never steals keyboard focus or blocks pointer input (non-reactive top chrome)                                                                                  | Pass (live GNOME 50.1 click pass-through + headless `Clutter.PickMode.REACTIVE` hits underlying Wayland surface)                    |
| Panel indicator icon is visible in the top bar while enabled and removed cleanly on disable with no Shell errors                                                      | Pass (headless GNOME 50.1 + live session verified by user)                                                                          |
| Clicking the panel indicator and selecting Preferences opens the GTK4/Libadwaita Preferences window                                                                   | Pass (headless GNOME 50.1 + live session verified by user)                                                                          |
| Switching `selection-style` live between `moji-gradient`, `monochrome`, and `system-accent` updates the next picker in dark, light, and high-contrast modes           | Pass (headless GNOME 50.1 + live session verified by user)                                                                          |
| Toggling languages in the Preferences `Languages` group (and leaving all off for system locale) updates the picker's first variant live without restarting            | Pending                                                                                                                             |
| Moji gradient highlight text remains clearly legible over the cyan-to-blue gradient in dark, light, and high-contrast modes                                           | Pass (headless GNOME 50.1 + live session verified by user)                                                                          |
| Confirm no typed characters or key codes appear in `journalctl` output                                                                                                | Pending                                                                                                                             |
| Verify unsupported applications (XWayland, Electron without Wayland IME) keep normal typing without errors                                                            | Pending                                                                                                                             |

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

### 2026-12-21: headless placement diagnostics (`add-picker-visual-style` task 1.1)

- Environment: Ubuntu 26.04.1 LTS, GNOME Shell 50.1 (`--headless --virtual-monitor 1920x1080 --no-x11`, isolated `dbus-run-session` and XDG directories), layout `us`, temporary geometry-only `[moji-diag]` logging (subsequently removed).
- **GNOME Text Editor (`org.gnome.TextEditor`, GTK4)**:
  - `focusWindowRect`: `{x: 610, y: 296, width: 700, height: 520}`.
  - `cursorRect`: `{x: 622, y: 355, width: 0, height: 17}` (advancing to `{x: 630, y: 358, width: 0, height: 17}` after typing `a`).
  - `pickerSize`: `{width: 64, height: 70}` → `pickerPos`: `{x: 590, y: 277}`, then `{x: 598, y: 280}` (above the caret; zero-width caret with positive height is normal in GTK4).
- **Firefox (`org.mozilla.firefox` 162.0.2, Flatpak Wayland)**:
  - `focusWindowRect`: `{x: 320, y: 70, width: 1280, height: 972}`.
  - Initial `cursorRect` on focus: `{x: 320, y: 70, width: 0, height: 0}` (empty `0×0` rect at the window origin).
  - URL bar (`Ctrl+L`): 1 ms later updated to `{x: 1349, y: 124, width: 0, height: 20}` → `pickerPos`: `{x: 1317, y: 46}` (above the URL bar caret).
  - Pending live check: web `<textarea>` focus inside a page (virtual pointer click in headless run triggered Overview).
- **Telegram (`org.telegram.desktop` 7.5.2, Flatpak Qt6/Wayland)**:
  - `focusWindowRect`: `{x: 560, y: 244, width: 800, height: 624}`.
  - Initial `cursorRect` after focusing the login phone field (before any key commit): `{x: 567, y: 331, width: 10, height: 23}` (top-left of client area, far from the blinking caret at `(892, 573)`) → first hold placed picker at `{x: 540, y: 253}` (top-left of window).
  - After committing a character, Telegram updated `cursorRect` to `{x: 892, y: 573, width: 10, height: 23}` → second hold placed picker at `{x: 865, y: 495}` (directly above the caret).
  - Pending live check: logged-in Telegram chat composer.
- **Ptyxis (`org.gnome.Ptyxis`, VTE terminal)**:
  - `focusWindowRect`: `{x: 634, y: 312, width: 652, height: 489}`.
  - Startup emitted `{x: 640, y: 365, width: 0, height: 0}` followed immediately by `focus_out` because `ptyxis-agent` failed to connect to the systemd user scope bus inside the isolated headless session (`Failed to connect to user scope bus via local transport`).
  - Pending live check: active shell prompt in Ptyxis in a full user session.
- **GNOME Shell Overview search (`St.Entry`, observed incidentally)**:
  - Initial `{x: 814, y: 53, width: 0, height: 0}` followed by `{x: 816, y: 55, width: 2, height: 17}` → `pickerPos`: `{x: 785, y: 80}` (placed below the search bar due to top monitor edge).
- **Key placement conclusion**: Empty `0×0` rectangles (`width <= 0 && height <= 0`) at non-zero window coordinates are emitted by Firefox, Ptyxis, and `St.Entry`, and must be treated as unusable so placement falls back to the focused window; zero-width carets with positive height (`width === 0, height > 0`) are valid (GTK4, Firefox). Telegram's initial stale/top-left non-empty `10×23` rectangle inside the window cannot be distinguished reliably from a real cursor and should be documented as a known application limit.

### 2026-12-21: headless visual glass, blur, pass-through, and lifecycle run (`add-picker-visual-style` tasks 2.2 / 2.4)

- Environment: Ubuntu 26.04.1 LTS, GNOME Shell 50.1 (`--headless --virtual-monitor 1920x1080 --no-x11`, isolated `dbus-run-session` and XDG directories), layout `us`, packaged extension (`dist/moji@devidence.dev.v0.0.0.shell-extension.zip`), GTK4 window with a high-contrast diagonal striped light/dark backdrop and an entry holding `u` (`ú`, `ü`).
- **Dark glass + orange accent** (`color-scheme='prefer-dark'`, `accent-color='orange'`): `.moji-picker.moji-picker-dark`, `Shell.BlurEffect` active (`radius=16`, `BACKGROUND` mode) on `.moji-picker-backdrop`, removed immediately on `hide()`.
- **Live style and accent switches (without restarting the extension)**:
  - Switched to `color-scheme='default'`, `accent-color='blue'` → next picker opened as `.moji-picker.moji-picker-light` with dark text, frosted light glass, and blue accent tile.
  - Switched to `color-scheme='prefer-dark'`, `accent-color='purple'` → next picker opened with purple accent tile.
  - Switched to `high-contrast=true` → next picker opened as `.moji-picker.moji-picker-high-contrast` (`#111111` opaque fill, 2 px solid `#ffffff` border, no blur effect).
- **Rounded-corner blur check**: Initial `border-radius: 12px` with blur on the outer container showed visible rectangular blur bleed outside the corners at 400% magnification. Switching to an inset `.moji-picker-backdrop` (`margin: 3px`) inside a `Clutter.BinLayout` under `.moji-picker` (`border-radius: 10px`) eliminated corner bleed completely at 400% zoom in both dark and light styles.
- **Input pass-through and lifecycle**: Across all four modes, `reactive=false`, `canFocus=false`, and `global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, cx, cy)` at the centre of the visible picker picked the underlying `MetaSurfaceActorWayland` window. Disabling `moji@devidence.dev` while the picker was open removed both picker and blur immediately, and 4 consecutive enable/disable cycles completed with zero JavaScript or Shell errors.
- Pending live user checks: real desktop wallpapers (light and dark), second monitor / side edges, live Ptyxis shell prompt, Firefox web `<textarea>`, and logged-in Telegram chat composer.

### 2026-12-21: live session verification (`add-picker-visual-style` tasks 1.1 / 2.4 / 3.2)

- Environment: Ubuntu 26.04.1 LTS, GNOME Shell 50.1 on Wayland (`2560×1600` at `1.333×` scale), system accent `orange`, packaged extension installed via `gnome-extensions install --force` and session restarted.
- **Note on conflicting background service**: `accentd.service` and `accentd-popup.service` were initially running on the host and intercepted vowels, showing a dark centre-screen popup in Telegram and terminal while Brave's address bar showed Moji's frosted glass picker for `ñ`. After stopping and disabling `accentd-popup.service` (user) and stopping `accentd.service` (system), Moji handled vowels and `ñ` cleanly across applications.
- **Result**:
  - Styles (dark, light, high contrast), rounded corners, and accent colour switching passed in the live session.
  - Pointer click pass-through through the visible picker passed in the live session.
  - Placement and appearance across apps were confirmed working after disabling `accentd`.
  - User noted Ubuntu's default `orange` GNOME accent colour felt out of place with Moji's branding; custom highlight options (Moji gradient default, theme monochrome, GNOME accent) are proposed as a follow-up change (`add-panel-and-preferences`).

### 2026-12-21: headless panel indicator, preferences, schema, and selection-style run (`add-panel-and-preferences`)

- Environment: Ubuntu 26.04.1 LTS (`LPX1`), GNOME Shell 50.1 (`--headless --no-x11 --wayland-display moji-wl --virtual-monitor 1280x800`), isolated `env -i` + `dbus-run-session` + XDG directories, layout `us`, extension files copied to `/tmp/moji-test` (removed after run).
- **Schema compilation**: `glib-compile-schemas --strict` succeeded with 0 errors (`gschemas.compiled`, 372 bytes). Default `selection-style` on a fresh profile read as `'moji-gradient'`.
- **Panel indicator & lifecycle**: `Main.panel.statusArea['moji@devidence.dev']` rendered `icons/moji-symbolic.svg` (`system-status-icon`) in the top bar (visually verified via screenshot) with menu items `Moji` (non-interactive subtitle), separator, and `Preferences`. Three consecutive `gnome-extensions disable` / `enable` cycles removed and restored the indicator cleanly with 0 JS errors. Activating the `Preferences` menu item launched `org.gnome.Shell.Extensions` (`Adw.PreferencesWindow`) with 0 JS errors.
- **Live `selection-style` matrix (9/9 screenshots visually verified)**: Holding `u` in a striped-backdrop GTK4 window without restarting the extension verified all 9 combinations:
  - Dark + `moji-gradient` (`#13d9e5` → `#164fef`, `#ffffff` text), Dark + `monochrome` (`#f6f5f4` fill, `#1c1c1e` text), Dark + `system-accent` (`orange` `#ed5b00`, `#ffffff` text).
  - Light + `moji-gradient`, Light + `monochrome` (`#1c1c1e` fill, `#f6f5f4` text), Light + `system-accent` (`blue` `#3584e4`, `#ffffff` text).
  - High contrast + `moji-gradient` (with 1 px `#ffffff` tile border), High contrast + `monochrome` (`#ffffff` fill, `#111111` text), High contrast + `system-accent`.
  - Across all 9 modes: `reactive=false`, `canFocus=false`, and 0 Moji/JS errors in the Shell log.
- Pending live user checks (task 4.2): installing the packaged zip in the user's real GNOME 50.1 session and clicking through the `Selection highlight` combo row in Preferences.

### 2026-12-21: headless preferences polish, translucent gradient, scale, and opacity run (`add-panel-and-preferences` tasks 5.1–5.4)

- Environment: Ubuntu 26.04.1 LTS (`LPX1`), GNOME Shell 50.1 (`--headless --no-x11 --wayland-display moji-wl --virtual-monitor 1280x800`), isolated `env -i` + `dbus-run-session`, extracted from packaged `dist/moji@devidence.dev.v0.0.0.shell-extension.zip` (built via `npm run pack` with `glib-compile-schemas --strict`).
- **GSettings defaults**: `selection-style='moji-gradient'`, `picker-scale=100`, `picker-opacity=75`, `selection-opacity=75`.
- **Preferences window (`prefs.js`)**: Opened via panel menu (`org.gnome.Shell.Extensions`, `640×680`) and visually verified via screenshot: live picker preview (`ú 1`, `ü 2`) over striped backdrop, `Adw.ToggleGroup` segmented tabs (`Moji gradient` | `Monochrome` | `System accent`), `Popup size` slider (`100%`), `Background opacity` slider (`75%`), and `Highlight opacity` slider (`75%`), all marks aligned with thumbs. Zero JS errors.
- **Scaled & translucent picker screenshots (GNOME Shell 50.1)**:
  - Default (`100%` scale, `75%` opacity, dark): `118×70`, `panelBg=rgba(24,24,28,192)`, translucent gradient `rgba(19,217,229,192)` → `rgba(22,79,239,192)`.
  - Small & translucent (`80%` scale, `40%` opacity, dark): `93×57`, `panelBg=rgba(24,24,28,102)`, gradient floored at `45%` alpha (`rgba(19,217,229,115)` → `rgba(22,79,239,115)`) with legible white text.
  - Large & opaque (`135%` scale, `100%` opacity, light): `159×92`, `panelBg=rgba(248,248,252,255)`, full-opacity gradient.
  - High contrast with low opacity (`100%` scale, `35%` opacity): stayed opaque `#111111` (`rgba(17,17,17,255)`) with 2 px `#ffffff` border and opaque gradient + 1 px `#ffffff` tile border.
- **Installation**: Reinstalled packaged zip on `LPX1` via `gnome-extensions install --force` (`Enabled: Yes`, `State: ACTIVE`) for live user logout/login verification (task 4.2).
- **Live session result (user verified)**: Panel indicator, Preferences window (`Adw.ToggleGroup` tabs, live preview, `Popup size`, `Background opacity`, and `Highlight opacity` sliders), and live picker appearance all passed in the user's real GNOME Shell 50.1 Wayland session.

## Automated headless check

- Headless GNOME Shell e2e check (keyboard flows, terminal and password bypass, extension-off control) lives in `tests/e2e/`.
- It runs only on the Ubuntu test laptop (LPX1) over SSH, never in the real session.
- Expected result: `SUMMARY 13 / 13`. Steps and cleanup are in `tests/e2e/README.md`.
- It does not cover picker position or visuals; keep the manual checks above for those.

## Before each release

- [ ] On the test laptop (LPX1), run `tests/e2e` with `./run.sh off` then `./run.sh on`; expect `SUMMARY 13 / 13` on `on`. Reason: `src/platform`, `src/ui` and `extension.js` have no Node tests and rely on GNOME Shell vfuncs and `Main.inputMethod.commit()`, which a Shell update can change.
