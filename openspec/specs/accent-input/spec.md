# accent-input Specification

## Purpose

Lets users type accented and special characters by holding a key, without disturbing ordinary typing.

## Requirements

### Requirement: Quick taps type normally
The system SHALL insert a supported character once, in typed order, when its key is released or another key is pressed before the hold delay (500 ms) elapses.

#### Scenario: Tap
- **WHEN** the user presses and releases `a` within the delay
- **THEN** exactly one `a` is inserted and no picker appears

#### Scenario: Rapid rollover typing
- **WHEN** the user presses `n`, then `o` before releasing `n`
- **THEN** the text reads `no`

#### Scenario: Unsupported key
- **WHEN** the user presses or holds a key without variants
- **THEN** the key behaves as without the extension, including auto-repeat

### Requirement: Holding opens the picker
The system SHALL show the variants of a supported character when its key is held for the delay, keep the picker open after release, and insert nothing until the session ends. Enabled languages (or the system locale when no languages are explicitly selected) SHALL place their preferred variants first, followed by the remaining macOS-ordered variants (capped at 9).

#### Scenario: Hold lowercase
- **WHEN** the user holds `u` with no language preference matching a supported override (default macOS order)
- **THEN** a picker offers `û`, `ü`, `ù`, `ú`, and `ū`, and no repeated `u` is inserted

#### Scenario: Language-prioritized ordering
- **WHEN** the user enables `Español` (or has a matching system locale with an empty `languages` list) and holds `e`
- **THEN** `é` is offered before the remaining macOS-ordered variants, capped at 9

#### Scenario: Uppercase
- **WHEN** the user holds `N` with Shift or Caps Lock
- **THEN** the picker offers `Ñ`

#### Scenario: Punctuation
- **WHEN** the user holds `?` or `!`
- **THEN** the picker offers `¿` or `¡` respectively

### Requirement: Selection and cancellation
While the picker is open, the system SHALL let the user select a variant with its number, or move with Left/Right and confirm with Enter or Space, and SHALL consume those keys.

#### Scenario: Number selection
- **WHEN** the picker for `e` is open and the user presses `1`
- **THEN** `è` is inserted, the picker closes and no `1` is typed

#### Scenario: Escape
- **WHEN** the user presses Escape
- **THEN** the plain character is inserted and the picker closes

#### Scenario: Typing continues
- **WHEN** the user presses any other key
- **THEN** the plain character is inserted, the picker closes and that key is processed normally

### Requirement: Shortcuts and input methods are preserved
The system SHALL NOT intercept keys pressed with Ctrl, Alt, Super or AltGr-level shortcuts, nor any key while a non-keyboard-layout input method is active.

#### Scenario: Shortcut
- **WHEN** the user holds Ctrl+A
- **THEN** the application receives the shortcut unchanged

#### Scenario: Composing input method
- **WHEN** the active input source is an input method engine
- **THEN** the extension intercepts nothing

#### Scenario: Character produced with AltGr
- **WHEN** AltGr produces a character without variants
- **THEN** it is typed normally

#### Scenario: Active preedit composition
- **WHEN** the input method is composing preedit text (such as a dead key sequence like Spanish `´` + `a`, Compose key, or `Ctrl+Shift+U`)
- **THEN** the extension does not intercept keys

### Requirement: Sensitive and unfocused contexts are bypassed
The system SHALL NOT intercept keys in password fields, fields marked hidden or sensitive, in locked sessions, or without a focused input-method text field.

#### Scenario: Password field
- **WHEN** the user holds `a` in a password field
- **THEN** the key behaves as without the extension

### Requirement: Focus loss discards the session
The system SHALL discard both pending and open sessions without inserting text when focus is lost. Input-source changes, transitions to ineligible contexts, and extension disable SHALL commit a pending held key's plain character rather than dropping it, while closing an open picker without inserting text. An application reset SHALL close an open picker without inserting text and keep a pending held key intact.

#### Scenario: Window switch
- **WHEN** focus moves to another window while the picker is open
- **THEN** the picker closes and no character is inserted anywhere

#### Scenario: Input-source change or ineligible context while pending
- **WHEN** the input source changes, the context becomes ineligible, or the extension is disabled while a held key is pending
- **THEN** the pending key's plain character is committed, whereas an open picker closes without inserting text

#### Scenario: Application reset
- **WHEN** the application resets the input method while a held key is pending
- **THEN** the pending key is kept and commits on release, whereas an open picker closes without inserting text

### Requirement: Privacy and cleanup
The system SHALL NOT log, store or transmit typed text, and SHALL remove its hooks, timers and picker when disabled.

#### Scenario: Disable while open
- **WHEN** the extension is disabled with the picker open
- **THEN** the picker disappears and typing behaves as before the extension was enabled
