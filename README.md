# moji

Type accented and special characters effortlessly.

Moji is a GNOME Shell extension for Wayland, inspired by [QuickAccent](https://github.com/victormasson/QuickAccent) and the press-and-hold accent menu in macOS.

## Status

Initial project scaffold. The keyboard input adapter and accent picker are pending implementation. GNOME Shell 50 is the initial target.

The first input prototype will use Spanish characters, including á, é, í, ó, ú, ü, ñ, ¿ and ¡. The intended public version will offer common multilingual variants with Spanish-first ordering.

## Development

Runtime code uses GJS and native GNOME libraries. Node.js is used for tooling and tests, with Biome as the development dependency.

```sh
npm ci
npm test
npm run check
npm run lint
npm run format
npm run coverage
npm run pack
```

Packaging requires GLib's `glib-compile-schemas` and either zip or Python 3. The package is written to `dist/moji@devidence.dev.v<version>.shell-extension.zip`.

The project uses OpenSpec for proposals, designs, specifications and implementation tasks. See [project conventions](openspec/config.yaml) and [manual checks](tests/MANUAL.md).

Use a GNOME Shell 50 Wayland session for graphical and keyboard validation. A nested development session can be started with `dbus-run-session gnome-shell --devkit --wayland` on supported systems.

CI and releases use the reusable GNOME extension workflows from [devidence-dev/workflows](https://github.com/devidence-dev/workflows). The SonarCloud job can be enabled after the project is provisioned.

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).
