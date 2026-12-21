# picker-appearance Specification

## Purpose

Defines where the accent picker appears and how it looks, so it is easy to find and read without disturbing typing.

## Requirements

### Requirement: Picker appears at the text cursor
The system SHALL show the picker just above the text cursor reported by the application, or just below it when there is no room above, fully inside the monitor that holds the cursor.

#### Scenario: Room above
- **WHEN** the picker opens with free space above the cursor
- **THEN** it appears above the cursor, horizontally centred on it

#### Scenario: Top edge
- **WHEN** the cursor is at the top of a monitor
- **THEN** the picker appears below the cursor without covering it

#### Scenario: Side edge and second monitor
- **WHEN** the cursor is near a side edge of any monitor
- **THEN** the picker stays fully visible on that monitor

### Requirement: Fallback stays with the focused window
The system SHALL place the picker near the bottom centre of the focused window when no usable cursor position is available, and near the bottom centre of the primary monitor only when there is no focused window.

#### Scenario: Application without cursor position
- **WHEN** an application reports no cursor position and the user holds `a`
- **THEN** the picker appears inside that application's window

#### Scenario: Position left over from another field
- **WHEN** focus moves to another field that has not reported a position
- **THEN** the previous field's position is not used

### Requirement: Glass appearance follows the system
The system SHALL draw the picker as a translucent blurred surface that follows the system light or dark style, scales according to `picker-scale` (`75%`–`150%`), adjusts background translucency according to `picker-opacity` (`30%`–`100%`), adjusts selected-item highlight translucency independently according to `selection-opacity` (`30%`–`100%`), and highlights the selection according to the configured `selection-style` (`moji-gradient` by default, `monochrome`, or `system-accent`), keeping characters readable.

#### Scenario: Dark style
- **WHEN** the system uses the dark style
- **THEN** the picker is dark glass with light characters

#### Scenario: Light style
- **WHEN** the system uses the light style
- **THEN** the picker is light glass with dark characters

#### Scenario: Moji gradient highlight (default)
- **WHEN** `selection-style` is `moji-gradient`
- **THEN** the selected variant is highlighted with Moji's translucent cyan-to-blue gradient (modulated by `picker-opacity`) and high-contrast light text

#### Scenario: Monochrome highlight
- **WHEN** `selection-style` is `monochrome`
- **THEN** the selected variant uses a dark fill with light text in light style, and a light fill with dark text in dark style

#### Scenario: System accent highlight
- **WHEN** `selection-style` is `system-accent`
- **THEN** the selected variant is highlighted with GNOME's system accent colour

#### Scenario: Appearance changes while running
- **WHEN** the user changes the system style, system accent colour, `selection-style`, `picker-scale`, `picker-opacity`, or `selection-opacity`
- **THEN** the next picker uses the new values without restarting the extension

#### Scenario: High contrast
- **WHEN** high contrast is enabled
- **THEN** the picker stays opaque with a solid border regardless of `picker-opacity` and keeps the selected variant clearly readable

### Requirement: Appearance never affects input
The system SHALL keep the picker non-interactive and SHALL remove every visual effect it created when the picker is destroyed.

#### Scenario: Pointer and keyboard
- **WHEN** the picker is visible
- **THEN** it takes no keyboard focus and clicks pass to what is underneath

#### Scenario: Disable while open
- **WHEN** the extension is disabled with the picker open
- **THEN** the picker and its blur disappear
