# panel-and-preferences Specification

## Purpose

Adds a top-bar panel indicator and a preferences window so users can access Moji settings and choose how the selected picker variant is highlighted.

## Requirements

### Requirement: Top-bar panel indicator
The system SHALL display a symbolic Moji icon in the GNOME Shell top bar while the extension is enabled and `show-panel-indicator` is true (default). Its menu SHALL contain a single `Preferences` action, as in mirx, and the switch that controls the icon SHALL be titled "Show icon in top bar". Turning `show-panel-indicator` off or disabling the extension SHALL remove the icon immediately.

#### Scenario: Enable and disable
- **WHEN** the extension is enabled with `show-panel-indicator` enabled
- **THEN** the symbolic Moji icon appears in the top bar
- **WHEN** `show-panel-indicator` is toggled off or the extension is disabled
- **THEN** the icon and its menu are removed cleanly with no Shell errors

#### Scenario: Open preferences from menu
- **WHEN** the user clicks the Moji top-bar icon and selects Preferences
- **THEN** the Moji preferences window opens

#### Scenario: Privacy and non-interference
- **WHEN** the user types normally or holds a key
- **THEN** the panel indicator never takes keyboard focus, intercepts typing, or displays typed text

### Requirement: Preferences window and persistence
The system SHALL provide a GTK4/Libadwaita preferences window backed by GSettings (`org.gnome.shell.extensions.moji`), with pages in the order General, Appearance and Languages, and SHALL persist all choices across sessions.

#### Scenario: Page contents
- **WHEN** the user opens Preferences
- **THEN** General holds the hold-delay slider and the "Show icon in top bar" switch
- **AND** Appearance holds a "Picker Appearance" group with a segmented control for `selection-style` (`Glass`, `Moji gradient`, `Monochrome`, `System accent`), a "White ring" switch for `selection-ring`, a segmented control for `picker-shape` (`Capsule`, `Rounded`), a `picker-scale` slider (75–150%), a "Glass translucency" slider for `picker-translucency` (0–100%) and a "Button highlight" slider for `picker-button-opacity` (0–100%), plus a read-only "Preview" group that redraws when these settings change
- **AND** Languages holds a `Languages` group of switches for `languages`

#### Scenario: Change selection highlight style
- **WHEN** the user selects `Glass`, `Moji gradient`, `Monochrome` or `System accent` in Preferences
- **THEN** the preview updates immediately and the choice is persisted in GSettings

#### Scenario: Adjust picker size and opacities
- **WHEN** the user drags the popup size, glass translucency or button highlight slider
- **THEN** the preview updates immediately and the integer value is persisted in GSettings

#### Scenario: Preview matches the picker
- **WHEN** the user changes the selection style, white ring, popup shape, popup size, glass translucency or button highlight
- **THEN** the preview shows the same highlight style, rim and highlight strength the picker uses at that setting, approximated with Cairo over a synthetic wallpaper

#### Scenario: Toggle preferred languages
- **WHEN** the user toggles one or more switches in the `Languages` group
- **THEN** `languages` is persisted as a string array (`as`) and the picker orders those languages' variants first without restarting; leaving all switches off (`[]`) follows the system locale

#### Scenario: Default values
- **WHEN** the extension is installed with no prior user configuration
- **THEN** `selection-style` defaults to `glass`, `selection-ring` to `false`, `picker-shape` to `capsule`, `picker-scale` to `90`, `picker-translucency` to `80`, `picker-button-opacity` to `15`, `languages` to `[]`, `show-panel-indicator` to `true`, and `hold-delay-ms` to `500`
