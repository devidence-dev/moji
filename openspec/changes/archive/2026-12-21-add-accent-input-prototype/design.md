# Design

## Context

`extension.js` has no settings schema in the prototype and only wires the controller lifecycle. See `docs/architecture.md`. The development host has no GNOME Shell, so every Shell API below is an **unverified assumption** until checked on a GNOME 50 session.

## Goals / Non-Goals

**Goals:** a testable pure session core and the thinnest possible GNOME adapters.

**Non-Goals:** settings, languages other than Spanish, support for clients without text input.

## Decisions

### Key delivery: the Shell input method
Override `vfunc_filter_key_event` on the Shell `InputMethod` prototype (`resource:///org/gnome/shell/misc/inputMethod.js`) with `InjectionManager`; call the original for every key not consumed. Returning `true` without re-notifying the event is assumed to drop it.
Alternatives: stage `captured-event` (assumed not to receive keys sent to Wayland clients); a custom IBus engine (separate process, replaces the user's layout); evdev/uinput (privileges, sees every keystroke).

### Insertion: `Main.inputMethod.commit()`
Alternative: a virtual keyboard, which depends on the layout containing the character.

Focus, content purpose and hints are read live from `Main.inputMethod` (`currentFocus`, `content_purpose`, `content_hints`); `notify::` signals end a session that becomes ineligible. Clutter only calls the `update_content_*` vfuncs on change, so they cannot seed this state. Mutter maps the Wayland PIN purpose to `NORMAL`.

### Deferred insertion
The press of a supported character is consumed and the character committed on release or on the next key. Passing the press through would make the client auto-repeat it, and replacing it later needs surrounding-text deletion, which terminals do not support. Trade-off: the character appears on release.

### Eligibility
Decide from the event's Unicode value (layout independent), modifiers, content purpose/hints reported to the input method, active preedit composition state (bypass while composing dead keys, Compose, or `Ctrl+Shift+U`), and the current input source type (`xkb` only). Anything unknown means pass through. Shift, Caps Lock and AltGr are allowed; Ctrl, Alt and Super are not.

### Structure
- `src/core/characters.js`: variant map.
- `src/core/holdSession.js`: state machine (idle, pending, open). Input: plain key, timer and focus events. Output: actions (consume or pass, commit text, show, move, hide, arm and cancel timer). No GNOME imports.
- `src/core/eligibility.js`, `src/core/inputContext.js`: eligibility rules and value mapping.
- `src/platform/inputMethodHook.js`: hook, event translation, commit, cursor rectangle.
- `src/ui/picker.js`: non-reactive `St` box added as top chrome; no grab, never takes focus.
- `src/application/accentController.js`: runs actions, owns the GLib timeout, `destroy()` undoes everything.

### Picker placement
Next to the last cursor rectangle reported to the input method, clamped to the monitor; fallback to bottom centre of the primary monitor.

### Privacy
Only the single pending character is held in memory. No logging of key or text values.

### Lifecycle
Releases of consumed presses are consumed too. Focus loss, input-source changes, and ineligible contexts discard pending and open sessions without inserting text; an application reset closes an open picker without discarding a pending held key. `disable()` removes the override, timeout and actor. The extension declares no `session-modes`, so the Shell disables it on the lock screen.

## Risks / Trade-offs

- [Key filtering assumption wrong] → task 2 is a manual spike before UI work.
- [Commit and a following key reorder in a client] → rollover manual check in GTK, VTE, Firefox.
- [Electron, XWayland, games get no input-method events] → they keep normal typing; documented as unsupported.
- [Games or held-key apps using a text field lose auto-repeat on supported letters] → accepted for the prototype.
