# panel-and-preferences Specification

## Purpose

Adds a top-bar panel indicator and a preferences window so users can access Moji settings and choose how the selected picker variant is highlighted.

## Requirements

### Requirement: Top-bar panel indicator
The system SHALL display a symbolic Moji icon in the GNOME Shell top bar while the extension is enabled and `show-panel-indicator` is true (default), provide a menu entry that opens Moji's preferences window, and remove the indicator immediately when `show-panel-indicator` is turned off or the extension is disabled.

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
The system SHALL provide a GTK4/Libadwaita preferences window backed by GSettings (`org.gnome.shell.extensions.moji`) with a live picker preview, a segmented control for `selection-style`, a slider for `picker-scale` (`75%`–`150%`), a slider for `picker-opacity` (`30%`–`100%`), a slider for `selection-opacity` (`30%`–`100%`), and a `Languages` group of switches for `languages` (GSettings `as`, default `[]` following the system locale), persisting all choices across sessions.

#### Scenario: Change selection highlight style
- **WHEN** the user selects `Moji gradient`, `Monochrome`, or `System accent` in the segmented control in Preferences
- **THEN** the live preview updates immediately and the setting is persisted in GSettings across reopening Preferences or restarting the session

#### Scenario: Adjust picker size and opacities
- **WHEN** the user drags the size (`75%`–`150%`), background opacity (`30%`–`100%`), or highlight opacity (`30%`–`100%`) slider in Preferences
- **THEN** the live preview scales or updates background and highlight translucency independently and immediately, persisting the integer percentages in GSettings

#### Scenario: Toggle preferred languages
- **WHEN** the user toggles one or more switches in the `Languages` group (`Español`, `Français`, `Deutsch`, `Português`, `Italiano`, `Català`)
- **THEN** `languages` is persisted as a string array (`as`) in GSettings and the picker orders those languages' variants first without restarting; leaving all switches off (`[]`) follows the system locale

#### Scenario: Default values
- **WHEN** the extension is installed with no prior user configuration
- **THEN** `selection-style` defaults to `moji-gradient`, `picker-scale` defaults to `100`, `picker-opacity` defaults to `75`, `selection-opacity` defaults to `75`, `languages` defaults to `[]`, `show-panel-indicator` defaults to `true`, and `hold-delay-ms` defaults to `500`
