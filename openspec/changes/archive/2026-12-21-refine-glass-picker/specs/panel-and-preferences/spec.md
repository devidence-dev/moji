## MODIFIED Requirements

### Requirement: Preferences window and persistence
The system SHALL provide a GTK4/Libadwaita preferences window backed by GSettings (`org.gnome.shell.extensions.moji`), with pages in the order General, Appearance and Languages, and SHALL persist all choices across sessions.

#### Scenario: Page contents
- **WHEN** the user opens Preferences
- **THEN** General holds the hold-delay slider and the "Show icon in top bar" switch
- **AND** Appearance holds a "Picker Appearance" group with a segmented control for `selection-style` (`Glass`, `Moji gradient`, `Monochrome`, `System accent`), a `picker-scale` slider (75–150%), a "Glass translucency" slider for `picker-translucency` (0–100%) and a "Button highlight" slider for `picker-button-opacity` (0–100%), plus a read-only "Preview" group that redraws when these settings change
- **AND** Languages holds a `Languages` group of switches for `languages`

#### Scenario: Change selection highlight style
- **WHEN** the user selects `Glass`, `Moji gradient`, `Monochrome` or `System accent` in Preferences
- **THEN** the preview updates immediately and the choice is persisted in GSettings

#### Scenario: Adjust picker size and opacities
- **WHEN** the user drags the popup size, glass translucency or button highlight slider
- **THEN** the preview updates immediately and the integer value is persisted in GSettings

#### Scenario: Preview matches the picker
- **WHEN** the user changes the selection style, popup size, glass translucency or button highlight
- **THEN** the preview shows the same highlight style, edge light and highlight strength the picker uses at that setting, approximated with Cairo over a synthetic wallpaper

#### Scenario: Toggle preferred languages
- **WHEN** the user toggles one or more switches in the `Languages` group
- **THEN** `languages` is persisted as a string array (`as`) and the picker orders those languages' variants first without restarting; leaving all switches off (`[]`) follows the system locale

#### Scenario: Default values
- **WHEN** the extension is installed with no prior user configuration
- **THEN** `selection-style` defaults to `glass`, `picker-scale` to `100`, `picker-translucency` to `80`, `picker-button-opacity` to `15`, `languages` to `[]`, `show-panel-indicator` to `true`, and `hold-delay-ms` to `500`
