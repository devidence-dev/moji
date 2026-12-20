# moji

Type accented and special characters effortlessly.

Moji is a GNOME Shell extension for Wayland, inspired by [QuickAccent](https://github.com/victormasson/QuickAccent) and the press-and-hold accent menu in macOS.

## Status

Spanish accent-input prototype targeting GNOME Shell 50 on Wayland.

Implemented:

- Press-and-hold Spanish accent variants: `a` (`á`), `e` (`é`), `i` (`í`), `o` (`ó`), `u` (`ú`, `ü`), `n` (`ñ`), `?` (`¿`), `!` (`¡`), and uppercase forms (`Á`, `É`, `Í`, `Ó`, `Ú`, `Ü`, `Ñ`).
- Quick taps insert the plain character on release (or when the next key is pressed during rapid rollover).
- Holding a supported key for 500 ms opens a non-reactive accent picker near the text cursor (or at the bottom centre of the primary monitor as a fallback).
- Select with number keys (`1`–`9`), or navigate with `Left`/`Right` and confirm with `Enter` or `Space`; press `Escape` to insert the plain character.
- Intercepts keys only through the GNOME Shell input method for focused, non-sensitive text fields while using a plain `xkb` keyboard layout.

GNOME Shell 50 runtime, keyboard, and graphical behaviour have not been verified on a live GNOME 50 session yet. See [tests/MANUAL.md](tests/MANUAL.md) for the pending manual verification checklist.

Out of scope for the prototype: preferences (delay, language, custom character sets), languages other than Spanish, pointer selection, and localization.

## Unsupported Applications and Known Limits

- **Applications without Wayland text-input support**: XWayland applications, Electron apps running without Wayland IME/text-input enabled, and games or raw-keyboard apps do not route keystrokes through the Shell input method. They keep normal typing without the accent picker.
- **Auto-repeat on supported keys**: In focused text fields that use the Shell input method, holding a supported Spanish character (`a`, `e`, `i`, `o`, `u`, `n`, `?`, `!`) opens the picker instead of auto-repeating the key. Unsupported keys keep normal auto-repeat.
- **PIN fields**: Mutter maps the Wayland `text-input` PIN purpose to `NORMAL` (`Clutter.InputContentPurpose` has no `PIN` member), so PIN fields are only bypassed when the application also sets `HIDDEN_TEXT` or `SENSITIVE_DATA` content hints.
- **Pre-existing focus on enable**: If a text field is already focused when the extension is enabled, the picker uses the fallback monitor position until the application reports a new cursor rectangle.

## Packing and Installing on GNOME 50

Packaging requires GLib's `glib-compile-schemas` and either `zip` or `python3`.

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

Runtime code uses GJS ES modules and native GNOME libraries (`St`, `Clutter`, `GLib`, `Adw`). Node.js is used for tooling and unit tests, with Biome as the only development dependency.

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
