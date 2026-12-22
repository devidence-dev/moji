<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="icons/moji-logo-dark.svg">
    <img src="icons/moji-logo.svg" width="328" alt="moji logo">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/devidence-dev/moji/actions/workflows/ci.yml"><img src="https://img.shields.io/github/check-runs/devidence-dev/moji/main?nameFilter=%F0%9F%A7%AA%20CI%20%2F%20%F0%9F%A7%AA%20Test&label=tests&logo=nodedotjs&logoColor=white" alt="tests"></a>
  <a href="https://github.com/devidence-dev/moji/actions/workflows/ci.yml"><img src="https://img.shields.io/github/check-runs/devidence-dev/moji/main?nameFilter=%F0%9F%A7%AA%20CI%20%2F%20%F0%9F%A7%B9%20Biome&label=biome&logo=biome&logoColor=white" alt="biome"></a>
  <a href="https://sonarcloud.io/summary/new_code?id=devidence-dev/moji"><img src="https://sonarcloud.io/api/project_badges/measure?project=devidence-dev_moji&metric=alert_status" alt="Quality Gate Status"></a>
  <a href="https://sonarcloud.io/summary/new_code?id=devidence-dev/moji"><img src="https://sonarcloud.io/api/project_badges/measure?project=devidence-dev_moji&metric=coverage" alt="Coverage"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--2.0--or--later-blue.svg?logo=gnu&logoColor=white" alt="License: GPL-2.0-or-later"></a>
</p>

# 🔤 moji

Type accented and special characters effortlessly: hold a key, pick the character. Everything stays on your machine.

Moji is a GNOME Shell extension for Wayland, inspired by [QuickAccent](https://github.com/victormasson/QuickAccent) and the press-and-hold accent menu in macOS.

Targets **GNOME Shell 50 on Wayland**, tested on Ubuntu 26.04 LTS (GNOME Shell 50.1). Other Shell versions are not declared compatible.

## ✨ Features

- ⌨️ **Press and hold** a letter or symbol (default 500 ms) to open a picker next to the text cursor. A quick tap types the plain character.
- 🍎 **macOS-style variants** for vowels, consonants and punctuation, upper and lower case, most common first, at most 9 per key.
- 🌍 **Language priority**: choose Spanish, French, German, Portuguese, Italian or Catalan and their accents come first (`a` then `1` gives `á` in Spanish). With none chosen, Moji follows your system language.
- 🔢 **Pick fast**: number keys `1`–`9`, or `Left`/`Right` and `Enter`/`Space`. `Esc` types the plain character.
- 🌗 **Adapts to what is behind it**: dark glass with white letters over dark content, white glass with dark letters over light content.
- 🪟 **Glass popup** (Vidrio look, started from [mirx](https://github.com/devidence-dev/mirx) and now different on purpose): glass that shows the content behind it and mirrors it in a thin band along the edges, dim enough to keep the letters readable, with a thin rim, soft shadow, and a wide pill behind the selected variant. High contrast switches to an opaque surface with a solid border. It never takes focus.
- ✨ **Short animations**: the popup fades and grows in (180 ms) and fades out (120 ms), and a glass pill slides to the selected variant over 260 ms, stretching and wobbling like a drop. GNOME's animation setting turns them off; typing is never delayed.
- 🎛️ **Preferences** with a live Cairo preview: General (hold delay, top-bar icon switch), Appearance (highlight style, white ring, popup shape and size, glass translucency, button highlight), Languages.
- 🔒 **Safe by default**: it ignores password fields, fields marked sensitive, terminals, the lock screen and non-`xkb` input sources.
- 🧹 **Clean**: no network, no history, no typed text stored. Disabling the extension restores normal typing.

## 📦 Installation

### 🚧 Releases (planned)

Packages will be published as `moji@devidence.dev.vX.Y.Z.shell-extension.zip` on the [releases page](https://github.com/devidence-dev/moji/releases) and on [extensions.gnome.org](https://extensions.gnome.org/). Until then, build from source.

### From source

You need Node.js, `glib-compile-schemas` (package `libglib2.0-bin`) and `zip` (or Python 3 as a fallback).

```sh
npm run pack
gnome-extensions install --force dist/moji@devidence.dev.v*.shell-extension.zip
```

Then **log out and back in** (Wayland only loads new extension code at login), and enable it:

```sh
gnome-extensions enable moji@devidence.dev
gnome-extensions prefs moji@devidence.dev
```

Updating works the same way: install the new package, then log out and in. To follow the Shell logs, or to turn it off:

```sh
journalctl -f -o cat /usr/bin/gnome-shell
gnome-extensions disable moji@devidence.dev
```

## 🖱️ Usage

Focus a text field and **hold** a supported key. After the hold delay (default 500 ms) a picker shows the numbered variants inside rounded buttons. Release the key and choose, or keep holding and choose.

| Key                  | Action                                     |
| -------------------- | ------------------------------------------ |
| Hold a supported key | Open the picker (500 ms default)           |
| Tap a supported key  | Type the plain character                   |
| `1`–`9`              | Type that variant                          |
| `Left` / `Right`     | Move the highlight                         |
| `Enter` / `Space`    | Type the highlighted variant               |
| `Esc`                | Type the plain character                   |
| Any other key        | Type the plain character, then the new key |

The first variant is highlighted, so hold, then `Enter` types it. Variants follow the macOS order unless you pick languages.

### Supported keys

| Group              | Keys (upper and lower case where it applies) |
| ------------------ | -------------------------------------------- |
| Vowels             | `a` `e` `i` `o` `u` `y`                      |
| Consonants         | `c` `d` `g` `k` `l` `n` `r` `s` `t` `w` `z`  |
| Symbols and others | `-` `'` `"` `.` `?` `!` `$` `%` `0`          |

Examples: `a` gives `à á â ä æ ã å ā`, `n` gives `ñ ń`, `s` gives `ß ś š`, `$` gives `€ £ ¥ ¢ ₹ ₩ ₽ ₺`.

## ⚙️ Preferences

Choose **Preferences** from the top bar icon menu, or run `gnome-extensions prefs moji@devidence.dev`. Pages are ordered **General**, **Appearance** (with a live preview), and **Languages**.

| Page       | Setting              | Default       | Notes                                                                                                    |
| ---------- | -------------------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| General    | Hold delay           | 500 ms        | 200–1000 ms; key hold time before the picker opens                                                       |
| General    | Show icon in top bar | On            | Show or hide the top-bar icon                                                                            |
| Appearance | Selection highlight  | Glass         | Glass, Moji gradient, Monochrome or System accent                                                        |
| Appearance | White ring           | Off           | Outline around the selected character on dark glass                                                      |
| Appearance | Popup shape          | Capsule       | Capsule (fully round ends) or Rounded                                                                    |
| Appearance | Popup size           | 90%           | 75–150%; scales the buttons, spacing and corner radius                                                   |
| Appearance | Glass translucency   | 80%           | 0–100%; dark glass: brightness (`0.8 × value / 80`); light glass: thins the white veil, 0 is solid white |
| Appearance | Button highlight     | 15%           | 0–100%; strength of the selected highlight, all styles                                                   |
| Languages  | Languages            | System locale | Español, Français, Deutsch, Português, Italiano, Català                                                  |

`Button highlight` at `28` shows each style at its designed strength; `0` is faint and `100` solid. High contrast ignores `Glass translucency` and `Button highlight` and renders an opaque `#111111` bar with a `2px` white border.

When several languages use the same key, the one higher in the list comes first. With none selected, Moji uses the first supported language of your system locale (`LANGUAGE`/`LANG`), so on a system whose language is supported you cannot get the plain macOS order by switching everything off.

## ⚠️ Known limits

- **Glass tone is chosen on open**: Moji averages the brightness of the pixels behind the popup when it opens (in memory only, never stored) and picks light or dark glass, whatever the system style. If the content changes while the popup is open, the tone stays until the next open.
- **Live blur backdrop**: blur uses per-actor `Clutter.Clone` copies of visible `global.window_group` descendants behind a padding-corrected `RoundedMask` shader (the verified spike variant). The clone list is built when the picker opens, so windows created, restacked, shown, hidden or moved under it while it stays open are not reflected until the next open. `top_window_group` (menus, popups) is not included in the blur.
- **Preview approximation**: the Preferences preview is rendered with Cairo in the GTK4 process and cannot blur the desktop; it approximates the glass surface over a synthetic wallpaper, with light glass in the light system style and dark glass in the dark one.
- **Terminals**: fields with the terminal content purpose are bypassed, because terminals do not mark password prompts (for example `sudo`) and the picker would reveal the held letter.
- **Applications without Wayland text-input support**: XWayland applications, Electron apps running without Wayland IME/text-input enabled, and games or raw-keyboard apps do not route keystrokes through the Shell input method. They keep normal typing without the picker.
- **Auto-repeat**: in supported fields, holding any key listed above opens the picker instead of repeating the key. Other keys keep normal auto-repeat.
- **PIN fields**: Mutter maps the Wayland `text-input` PIN purpose to `NORMAL` (`Clutter.InputContentPurpose` has no `PIN` member), so PIN fields are only bypassed when the application also sets `HIDDEN_TEXT` or `SENSITIVE_DATA` content hints.
- **Pre-existing focus on enable**: if a text field is already focused when the extension is enabled, the picker uses the focused-window fallback (or the primary monitor) until the application reports a usable cursor rectangle.
- **Inaccurate cursor rectangles**: some applications report a valid-looking but inaccurate cursor rectangle (for example, Telegram on Qt6/Wayland initially reports one near the top-left of its client area). Moji cannot tell that from a real cursor.

## 🛠️ Development

Node with no runtime dependencies. [Biome](https://biomejs.dev/) is the only devDependency (`npm ci`).

```sh
npm test         # Node test suite
npm run lint     # Biome lint and format check
npm run format   # Biome: apply formatting and safe fixes
npm run coverage # tests with coverage, writes lcov.info
npm run check    # metadata, JS syntax and schema files
npm run glsl     # compile the glass shader (needs glslang-tools)
npm run pack     # build dist/moji@devidence.dev.v<version-name>.shell-extension.zip
```

Runtime code is GJS ES modules on native GNOME libraries (`St`, `Clutter`, `GLib`). Pure logic lives in `src/core` and is unit tested without GNOME; the Shell adapters are in `src/platform` and `src/ui`. See [architecture](docs/architecture.md) and [project conventions](openspec/config.yaml).

### 🚀 Releasing

Run the **Release** workflow from the Actions tab on the default branch. Pick `bump` (`patch`, `minor` or `major`) or set `custom_tag` (for example `v1.2.3`, which overrides `bump`), and optionally tick `prerelease`. It checks the code, packs the zip and publishes a GitHub Release with that tag, and refuses a tag that already exists. The git tag is the source of truth: the workflow stamps it into `metadata.json` and `package.json` in the CI workspace only.

## 🧪 Testing

The Node tests do not run GNOME Shell. Two more layers cover the rest:

- **Headless e2e**: [`tests/e2e/`](tests/e2e/README.md) starts an isolated GNOME Shell 50 with injected keys and checks tap, rollover, hold and select, `Esc`, Shift, Ctrl, the terminal and password bypass, and the language setting. It runs on a test machine, never in your session.
- **Manual checks**: [`tests/MANUAL.md`](tests/MANUAL.md) lists what needs a real screen: popup position, glass appearance, Preferences and specific applications. Checks not yet run are marked pending there.

## 🧭 How it was built

Moji was vibe-coded with AI coding assistants. To keep that orderly, it follows a spec-driven workflow with [OpenSpec](https://github.com/Fission-AI/OpenSpec): every change goes through proposal, specs, design and tasks before implementation, and is archived after verification. The living capability specs are in [`openspec/specs/`](openspec/specs/), and finished changes are kept in [`openspec/changes/archive/`](openspec/changes/archive/).

Every push and pull request is validated by CI, using the reusable `ci-gnome-extension.yml` from `devidence-dev/workflows`: Biome lint and format, the Node test suite, coverage uploaded to SonarCloud with a blocking Quality Gate, secret scanning, and the pack build check.

## Part of the devidence suite

Moji started from the dark-glass "Vidrio" look of [mirx](https://github.com/devidence-dev/mirx), and shares its OpenSpec workflow; its glass now differs on purpose, so the two no longer match exactly. mirx is a GNOME Shell screenshot and annotation extension. Both extensions are packaged independently and use separate GType prefixes so they can run side by side in the same `gnome-shell` process.

## 📜 License

Moji is free software, licensed under the GNU General Public License, version 2 or (at your option) any later version (GPL-2.0-or-later). See [LICENSE](LICENSE).

Copyright (C) 2026 PX1
