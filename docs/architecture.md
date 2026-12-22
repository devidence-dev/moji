# Architecture

Moji follows a thin-adapter layout separating pure input state from GNOME Shell integration.

## Modules

- `extension.js`: owns the GNOME Shell lifecycle (`enable`/`disable`), constructs the `GLib` timeout adapter, caches active languages from GSettings (updated via `changed::languages`), and wires `AccentController` with `InputMethodHook`, `HoldSession`, and `AccentPicker`.
- `src/core/`: platform-independent domain logic with no GNOME (`gi://` or `resource://`) imports:
  - `characters.js`: base-to-variant lookup built from `BASE_VARIANTS` (macOS-style vowels, consonants, and symbols/punctuation; max 9 variants per key) and `LANGUAGE_VARIANTS` (`es`, `fr`, `de`, `pt`, `it`, `ca`), with `resolveLanguages` to derive the active language list from explicit selection or system locale and order preferred variants first.
  - `holdSession.js`: pure press-and-hold state machine (`idle`, `pending`, `open`) that consumes plain translated key, timer, discard (focus loss, layout change, ineligible context), and reset events and emits ordered declarative actions (`armTimer`, `cancelTimer`, `commit`, `show`, `move`, `hide`).
  - `commitQueue.js`: pure commit-ordering queue that holds Moji commits behind in-flight asynchronous IBus key events, ignores untracked or synthetic `notify_key_event` calls, clears on focus loss, and flushes on IBus disconnect or hook destroy. `inputMethodHook.js` joins texts that become ready in the same main-loop turn into one commit, because a Wayland client keeps only the last of several.
  - `eligibility.js`: fail-closed context eligibility rules (including preedit/composing bypass).
  - `inputContext.js`: pure Clutter purpose/hints mappers, precomputed modifier mask check, eligibility context builder, and cursor rectangle normalization.
  - `tokens.js`: pure design constants (glass, colours, picker sizes) shared by the core appearance logic and the `src/ui` surfaces.
- `src/platform/inputMethodHook.js`: GNOME Shell `InputMethod` prototype adapter using `InjectionManager`. Overrides `vfunc_filter_key_event`, `vfunc_focus_out`, `vfunc_reset`, and `vfunc_set_cursor_location`; reads `Main.inputMethod.currentFocus`, `content_purpose`, and `content_hints`; listens to `notify::content-purpose` and `notify::content-hints`; tracks the active input source type (`xkb` only) and preedit/composing state; commits Unicode text via `Main.inputMethod.commit()`; and restores all overrides and signals on `destroy()`.
- `src/platform/backdropSample.js`: paints the stage area behind the picker into a small texture, reads it back in memory and returns its mean luminance; `picker.js` uses it on each open to choose light or dark glass, and stays on dark glass if the read fails.
- `src/ui/picker.js` and `stylesheet.css`: non-reactive `St.BoxLayout` overlay added via `Main.layoutManager.addTopChrome(...)`. Never grabs input or takes focus. Renders numbered variants with the selected variant highlighted, positioned next to the last reported cursor rectangle clamped to its monitor, with a fallback to the bottom centre of the primary monitor.
- `src/application/accentController.js`: connects `InputMethodHook`, `HoldSession`, `AccentPicker`, and the single timeout adapter through constructor injection so Node tests can verify action ordering, commit-before-return, timer invariants, and `destroy()` cleanup.
- `scripts/` and `tests/`: Node.js syntax/metadata checks, unit tests (`node:test`), reproducible packaging, and manual GNOME 50 verification checklists.
- `openspec/`: change proposals, designs, specs, and task lists.

## Key Design Decisions and Limits

- **Deferred insertion**: Pressing a supported key is consumed and committed on release or on the next key press so Wayland clients do not auto-repeat the character while it is held.
- **Fail-closed interception**: Unknown, unfocused, locked, sensitive (`password`, `HIDDEN_TEXT`, `SENSITIVE_DATA`; PIN fields are only bypassed when they set hidden-text or sensitive hints because Mutter maps Wayland PIN to `NORMAL`), active preedit/composing (dead keys, Compose, `Ctrl+Shift+U`), or non-`xkb` contexts pass keys through untouched. Modifiers use a precomputed bitmask check that allows Shift, Caps Lock, Num Lock, and AltGr while passing through Ctrl, Alt, and Super shortcuts.
- **App reset vs discard**: Focus loss discards both pending and open sessions without inserting text. Input-source changes, transitions to ineligible contexts, and extension disable commit a pending held key's plain character rather than dropping it, while closing an open picker without inserting text. An application reset closes an open picker without inserting text and keeps a pending held key intact (so fast typing is not dropped).
- **Privacy**: Only the single active key session is kept in memory. Typed characters and key codes are never logged, stored, or transmitted, and picker child labels are destroyed when hidden.
- **Unsupported clients**: Applications without Wayland text-input / Shell input-method support (such as XWayland apps, Electron apps without Wayland IME enabled, and games) bypass the hook and keep normal typing.
- **Verification status**: GNOME Shell 50.6 / Mutter 50.6 APIs in `extension.js`, `src/platform/inputMethodHook.js`, and `src/ui/picker.js` were checked against Shell/Mutter sources and typelibs; live Shell runtime behaviour remains pending manual checks in `tests/MANUAL.md`.
