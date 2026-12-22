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

### Requirement: Appearance never affects input
The system SHALL keep the picker non-interactive and SHALL remove every visual effect it created when the picker is destroyed.

#### Scenario: Pointer and keyboard
- **WHEN** the picker is visible
- **THEN** it takes no keyboard focus and clicks pass to what is underneath

#### Scenario: Disable while open
- **WHEN** the extension is disabled with the picker open
- **THEN** the picker and its blur disappear

### Requirement: Dark glass surface
The system SHALL draw the picker as a rounded (22 px radius, scaled by `picker-scale`) dark glass surface with a blurred backdrop of the content behind it, a transparent `1px` border, refraction of the backdrop near the edge with boosted colour, a capped backdrop lifted towards white, a white `1px` line and glow along the top and bottom edges, a dark `1px` line along the sides, both lines fading out over a bright backdrop until they are absent over the brightest, and a separate faint soft shadow, regardless of the system light or dark style. The backdrop blur brightness SHALL be `0.8 × picker-translucency / 80`, where `picker-translucency` is 0–100 and defaults to 80.

#### Scenario: Default look
- **WHEN** the picker opens with default settings
- **THEN** it is a rounded glass bar with a capped, lifted blurred backdrop bent at its edge, a white line and glow on its top and bottom edges, a dark line on its sides, a faint shadow, and its characters are light

#### Scenario: Light system style
- **WHEN** the system uses the light style
- **THEN** the picker is still dark glass with light characters

#### Scenario: Translucency changes while running
- **WHEN** the user changes `picker-translucency` and opens the picker again
- **THEN** the next picker uses the new blur brightness without restarting the extension

#### Scenario: Popup size
- **WHEN** `picker-scale` is 75, 100 or 150
- **THEN** each variant is a 46×60 px button with a 16 px radius at 100 %, scaled by the setting, and its character and number scale with it

### Requirement: Variant buttons
The system SHALL show each variant as a rounded vertical button containing its character and, below it, its one-based index number. The selected variant is the only one with a highlight.

#### Scenario: Index numbers
- **WHEN** the picker shows five variants
- **THEN** the buttons are numbered 1 to 5 and the highlight moves with the selection

### Requirement: Selection highlight styles
Outside high contrast, every highlight SHALL have a `2px` ring of `rgba(255, 255, 255, 0.4)`. The system SHALL highlight the selected variant according to `selection-style`, which is `glass` (default), `moji-gradient`, `monochrome` or `system-accent`. Unknown values SHALL fall back to `glass`.

#### Scenario: Glass highlight (default)
- **WHEN** `selection-style` is `glass`
- **THEN** the selected button has a top-to-bottom translucent white fill whose strength follows `picker-button-opacity`, with white text, or dark text once the top of the fill is above 0.45 alpha

#### Scenario: Moji gradient highlight
- **WHEN** `selection-style` is `moji-gradient`
- **THEN** the selected button has Moji's cyan-to-blue gradient, at alpha 0.75 when `picker-button-opacity` is 28, and white text

#### Scenario: Monochrome highlight
- **WHEN** `selection-style` is `monochrome`
- **THEN** the selected button has a light fill, with dark text above 0.45 alpha and white text below it

#### Scenario: System accent highlight
- **WHEN** `selection-style` is `system-accent`
- **THEN** the selected button uses GNOME's system accent colour, at alpha 0.75 when `picker-button-opacity` is 28, with the accent foreground colour for text

#### Scenario: Invalid stored value
- **WHEN** `selection-style` holds a value that is not one of the four
- **THEN** the picker uses `glass`

### Requirement: Button highlight setting
The system SHALL use `picker-button-opacity` (0–100, default 15) to set the strength of the selected highlight in all four styles. At 28 each style SHALL show its designed strength; lower values SHALL fade it and 100 SHALL make it solid.

#### Scenario: Button highlight at its default
- **WHEN** `picker-button-opacity` is 15 and `selection-style` is `glass`
- **THEN** the highlight has a strength of 0.15

#### Scenario: Button highlight at maximum
- **WHEN** `picker-button-opacity` is 100
- **THEN** the highlight of every style is at its strongest

### Requirement: High contrast stays opaque
The system SHALL keep the picker opaque with a solid border when high contrast is enabled, regardless of `picker-translucency` and `picker-button-opacity`, and SHALL keep the selected variant clearly readable.

#### Scenario: High contrast
- **WHEN** high contrast is enabled
- **THEN** the picker has no blur, an opaque dark background, a 2 px white border, and the selected variant uses the high-contrast highlight for `selection-style`

### Requirement: Picker animates without delaying input
The system SHALL fade and scale the picker in when it opens and fade it out when it closes, using the Shell's enable-animations setting. Animations SHALL never delay typing, and the selection change SHALL slide and stretch one selection pill to the new variant.

#### Scenario: Appear
- **WHEN** the picker opens
- **THEN** it fades in and grows from 92 % to 100 % over 180 ms, from the edge nearest the cursor

#### Scenario: Selection change
- **WHEN** the selected variant changes while the picker is open
- **THEN** the pill slides to the new variant over 280 ms, stretching like a drop and then settling

#### Scenario: Disappear
- **WHEN** the picker closes
- **THEN** it fades out over 120 ms, and its blur and variant buttons are removed only after the fade ends

#### Scenario: Animations disabled
- **WHEN** GNOME's enable-animations setting is off
- **THEN** the picker appears and disappears without animation

#### Scenario: Typing is not delayed
- **WHEN** the picker closes or a variant is chosen during an animation
- **THEN** the character is typed at once and the next key is not held back by the fade
