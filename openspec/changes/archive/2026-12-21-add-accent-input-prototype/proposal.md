# Proposal

## Why

Moji is only a scaffold: nothing lets a user type an accented character. The input path (key delivery and Unicode insertion on GNOME Shell 50 Wayland) is the main technical unknown and must be prototyped first.

## What Changes

- Press-and-hold a supported character (macOS style) to open an accent picker; a quick tap types it as usual.
- Spanish variants: á é í ó ú ü ñ ¿ ¡ and their uppercase forms.
- Select with number keys, or arrows plus Enter/Space; Escape keeps the plain character.
- Intercept keys only through the Shell input method, only for focused non-sensitive text fields with a plain keyboard layout.
- Because Wayland clients repeat held keys themselves, a supported character is inserted on key release (or when the next key arrives), not on key press.

Existing behavior: the extension loads settings on enable and the preferences window shows a placeholder. All input behavior is new.

Out of scope: preferences (delay, language, character sets), other languages, applications without input-method support, pointer selection, localization.

## Capabilities

### New Capabilities

- `accent-input`: press-and-hold accent selection and insertion into the focused text field.

### Modified Capabilities

None.

## Impact

New modules under `src/`, changes to `extension.js`, `stylesheet.css`, tests and documentation. No new dependencies. GNOME APIs are not verified locally (no GNOME Shell on the development host), so every graphical and keyboard check stays pending until run on a GNOME 50 session.
