# Spec Delta

## Purpose

Adds a top-bar panel indicator and a preferences window so users can access Moji settings and choose how the selected picker variant is highlighted.

## ADDED Requirements

### Requirement: Top-bar panel indicator
The system SHALL display a symbolic Moji icon in the GNOME Shell top bar while the extension is enabled, provide a menu entry that opens Moji's preferences window, and remove the indicator when the extension is disabled.

#### Scenario: Enable and disable
- **WHEN** the extension is enabled
- **THEN** the symbolic Moji icon appears in the top bar
- **WHEN** the extension is disabled
- **THEN** the icon and its menu are removed cleanly with no Shell errors

#### Scenario: Open preferences from menu
- **WHEN** the user clicks the Moji top-bar icon and selects Preferences
- **THEN** the Moji preferences window opens

#### Scenario: Privacy and non-interference
- **WHEN** the user types normally or holds a key
- **THEN** the panel indicator never takes keyboard focus, intercepts typing, or displays typed text

### Requirement: Preferences window and persistence
The system SHALL provide a GTK4/Libadwaita preferences window backed by GSettings (`org.gnome.shell.extensions.moji`) to configure the picker selection highlight style, persisting the choice across sessions.

#### Scenario: Change selection highlight style
- **WHEN** the user selects `Moji gradient`, `Monochrome (Black / White)`, or `GNOME accent colour` in Preferences
- **THEN** the setting is persisted in GSettings and remains selected after reopening Preferences or restarting the session

#### Scenario: Default value
- **WHEN** the extension is installed with no prior user configuration
- **THEN** `selection-style` defaults to `moji-gradient`
