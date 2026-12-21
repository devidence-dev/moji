<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="icons/moji-logo-dark.svg">
    <img src="icons/moji-logo.svg" width="328" alt="moji logo">
  </picture>
</p>

# moji

Type accented and special characters effortlessly.

Moji is a GNOME Shell extension for Wayland, inspired by [QuickAccent](https://github.com/victormasson/QuickAccent) and the press-and-hold accent menu in macOS.

## Status

Accent-input extension targeting GNOME Shell 50 on Wayland.

Implemented:

- Press-and-hold macOS-style accent and symbol variants (US layout base keys, upper and lower case, ordered most-common first):
  - Vowels: `a`/`A`, `e`/`E`, `i`/`I`, `o`/`O`, `u`/`U`, `y`/`Y`
  - Consonants: `c`/`C`, `d`/`D`, `g`/`G`, `k`/`K`, `l`/`L`, `n`/`N`, `r`/`R`, `s`/`S`, `t`/`T`, `w`/`W`, `z`/`Z`
  - Symbols & punctuation: `-`, `'`, `"`, `.`, `?`, `!`, `$`, `%`, `0`
- Quick taps insert the plain character on release (or when the next key is pressed during rapid rollover).
- Holding a supported key for 500 ms opens a non-reactive frosted glass accent picker near the text cursor (or near the bottom centre of the focused window, falling back to the primary monitor only when no window is focused). Its appearance follows the system light/dark style, accent colour, and high-contrast mode.
- Select with number keys (`1`–`9`), or navigate with `Left`/`Right` and confirm with `Enter` or `Space`; press `Escape` to insert the plain character.
- Intercepts keys only through the GNOME Shell input method for focused, non-sensitive text fields while using a plain `xkb` keyboard layout.
- Top-bar panel indicator (`icons/moji-symbolic.svg`) with a menu entry to open Preferences, removed cleanly when the extension is disabled.
- GTK4/Libadwaita Preferences window, persisted via GSettings (`org.gnome.shell.extensions.moji`), with a live picker preview, segmented highlight selector (`Moji gradient` default, `Monochrome`, `System accent`), popup size slider (`75%`–`150%`, default `100%`), background opacity slider (`30%`–`100%`, default `75%`), and highlight opacity slider (`30%`–`100%`, default `75%`; high contrast remains opaque).

Key interception, tap/hold/select commits, and the terminal/password bypass were verified on 2026-12-21 in a headless GNOME Shell 50.1 session with injected keys; picker position, appearance, and behaviour in a full user session have not been verified yet. See [tests/MANUAL.md](tests/MANUAL.md) for the pending manual verification checklist.

Out of scope for the prototype: hold-delay tuning, language/character-set selection, custom colour pickers, pointer selection, panel disable toggle, and localization.

## Unsupported Applications and Known Limits

- **Terminals**: fields with the terminal content purpose are bypassed, because terminals do not mark password prompts (for example `sudo`) and the picker would reveal the held letter.
- **Applications without Wayland text-input support**: XWayland applications, Electron apps running without Wayland IME/text-input enabled, and games or raw-keyboard apps do not route keystrokes through the Shell input method. They keep normal typing without the accent picker.
- **Auto-repeat on supported keys**: In focused text fields that use the Shell input method, holding a supported base key (`a`, `e`, `i`, `o`, `u`, `y`, `c`, `d`, `g`, `k`, `l`, `n`, `r`, `s`, `t`, `w`, `z` in lower/upper case, plus `-`, `'`, `"`, `.`, `?`, `!`, `$`, `%`, `0`) opens the picker instead of auto-repeating the key. Unsupported keys keep normal auto-repeat.
- **PIN fields**: Mutter maps the Wayland `text-input` PIN purpose to `NORMAL` (`Clutter.InputContentPurpose` has no `PIN` member), so PIN fields are only bypassed when the application also sets `HIDDEN_TEXT` or `SENSITIVE_DATA` content hints.
- **Pre-existing focus on enable**: If a text field is already focused when the extension is enabled, the picker uses the focused-window fallback (or the primary monitor if no window is focused) until the application reports a usable cursor rectangle.
- **Inaccurate application cursor rectangles**: Some applications report a valid-looking but inaccurate cursor rectangle inside the window (for example, Telegram on Qt6/Wayland initially reports a rectangle near the top-left of its client area before the first committed character and updates to the actual caret afterwards). Moji cannot reliably distinguish an inaccurate non-empty rectangle from a real cursor.

## Packing and Installing on GNOME 50

Packaging requires `glib-compile-schemas` (to validate the GSettings schema) and either `zip` or `python3`.

```sh
npm run pack
gnome-extensions install --force dist/moji@devidence.dev.v0.0.0.shell-extension.zip
```

Then start a new GNOME Shell 50 Wayland session (log out and back in, or launch a nested session on supported systems with `dbus-run-session gnome-shell --devkit --wayland`) and enable the extension:

```sh
gnome-extensions enable moji@devidence.dev
```

To inspect GNOME Shell logs while testing or disable the extension afterwards:

```sh
journalctl -f -o cat /usr/bin/gnome-shell
gnome-extensions disable moji@devidence.dev
```

## Development

Runtime code uses GJS ES modules and native GNOME libraries (`St`, `Clutter`, `GLib`). Node.js is used for tooling and unit tests, with Biome as the only development dependency.

```sh
npm ci
npm test
npm run check
npm run lint
npm run format
npm run coverage
npm run pack
```

The project uses OpenSpec for proposals, designs, specifications and implementation tasks. See [architecture](docs/architecture.md), [project conventions](openspec/config.yaml) and [manual checks](tests/MANUAL.md).

CI and releases use the reusable GNOME extension workflows from [devidence-dev/workflows](https://github.com/devidence-dev/workflows). The SonarCloud job is enabled in CI.

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).
