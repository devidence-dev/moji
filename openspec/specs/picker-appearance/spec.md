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

### Requirement: Glass tone follows the backdrop
The system SHALL measure the mean luminance of the screen area behind the picker each time it opens, and SHALL use light glass when it is above 0.5 and dark glass otherwise, regardless of the system light or dark style. If the measurement fails, it SHALL use dark glass. The measured pixels SHALL NOT be stored.

#### Scenario: Light page
- **WHEN** the picker opens over a white page, in either system style
- **THEN** it is white glass with dark characters

#### Scenario: Dark page
- **WHEN** the picker opens over a dark page, in either system style
- **THEN** it is dark glass with light characters

### Requirement: Light glass surface
Over a light backdrop the system SHALL draw the same rounded surface with the same bevel and the same blur, not dimmed, under a white veil of `1 − picker-translucency / 200`, with a thin bright rim lit along the same diagonal and a fainter shadow. Over an almost white page the content behind SHALL fade more than over colours.

#### Scenario: Colour behind light glass
- **WHEN** the picker opens over bright coloured content
- **THEN** the colours show through as soft tints and the characters are dark

#### Scenario: Text behind light glass
- **WHEN** the picker opens over dark text on a white page
- **THEN** that text can be recognised very faintly through the glass, mirrored in a thin band along the edges, and the characters stay clearly readable

#### Scenario: Translucency at minimum
- **WHEN** `picker-translucency` is 0
- **THEN** the light glass is solid white

### Requirement: Dark glass surface
Over a dark backdrop the system SHALL draw the picker as a dark glass surface with a transparent `1px` border, a near-black body, a thin light rim, brightest at the top left and bottom right corners and tinted by the colour right under it, a soft gloss on the bevel that makes reflections stronger towards the edge and fades out before the letters, and a separate faint soft shadow. The content behind it SHALL stay recognisable but faint: slightly blurred, with its brightness squeezed so that even white stays dark enough for the numbers to be read, and with dark saturated colours boosted, greyish ones left alone and strong ones held back. It SHALL be blurred before it is bent. The middle of the bar SHALL be flat glass; only a round bevel along the edge, 0.26 of the bar's height wide, SHALL bend the content, so that a thin band shows the inside of the bar again, squeezed and mirrored. Every length of the glass (lens, blur, rim) SHALL be a share of the bar's height, so that it looks the same at any popup size, display scale or resolution. The backdrop brightness SHALL be `0.8 × picker-translucency / 80`, where `picker-translucency` is 0–100 and defaults to 80.

#### Scenario: Default look
- **WHEN** the picker opens over a dark backdrop with default settings
- **THEN** it is a rounded near-black glass bar with a thin light rim and a faint shadow, and its characters are light

#### Scenario: Text behind dark glass
- **WHEN** the picker opens over light text on a dark page
- **THEN** that text can be recognised faintly through the glass, undistorted in the middle and mirrored in a thin band along the edges, and the characters stay clearly readable

#### Scenario: Same glass at any scale
- **WHEN** the same content is behind the picker at display scales of 100 %, 150 % and 200 %
- **THEN** the glass, its reflections and its rim look the same, only sharper

#### Scenario: Translucency changes while running
- **WHEN** the user changes `picker-translucency` and opens the picker again
- **THEN** the next picker uses the new backdrop brightness, or the new veil on light glass, without restarting the extension

#### Scenario: Popup size
- **WHEN** `picker-scale` is 75, 100 or 150
- **THEN** each variant is a 50×56 px cell and the selected one a 76×56 px pill at 100 %, wider than tall and centred on its variant, all scaled by the setting, and its character and number scale with it

### Requirement: Popup shape
The system SHALL draw the popup and the selected button in the shape set by `picker-shape`, on light and dark glass and in high contrast. `capsule` (default) SHALL have fully round ends at every popup size; `rounded` SHALL have a 20 px panel radius and a 16 px button radius at 100 %, scaled by `picker-scale`. Unknown values SHALL fall back to `capsule`.

#### Scenario: Change shape while running
- **WHEN** the user changes `picker-shape` and opens the picker again
- **THEN** the next picker uses the new shape without restarting the extension

### Requirement: Variant buttons
The system SHALL show each variant as a cell containing its character and, below it, its one-based index number. The selected variant is the only one with a highlight: a pill wider than its cell.

#### Scenario: Index numbers
- **WHEN** the picker shows five variants
- **THEN** the buttons are numbered 1 to 5 and the highlight moves with the selection

### Requirement: Selection highlight styles
On dark glass, every highlight SHALL have a `2px` ring (scaled by `picker-scale`) of `rgba(255, 255, 255, 0.4)` while `selection-ring` is on; with it off, which is the default, and always on light glass, there SHALL be no ring and the button SHALL keep its size. With it off on dark glass, the `glass` fill SHALL never go below 0.08 alpha, so the selection always shows. High contrast SHALL ignore `selection-ring`. The system SHALL highlight the selected variant according to `selection-style`, which is `glass` (default), `moji-gradient`, `monochrome` or `system-accent`. Unknown values SHALL fall back to `glass`.

#### Scenario: Glass highlight (default)
- **WHEN** `selection-style` is `glass` on dark glass
- **THEN** the selected button has a flat translucent white fill whose strength follows `picker-button-opacity`, with white text, or dark text once the fill is above 0.45 alpha

#### Scenario: Moji gradient highlight
- **WHEN** `selection-style` is `moji-gradient` on dark glass
- **THEN** the selected button has Moji's cyan-to-blue gradient, at alpha 0.75 when `picker-button-opacity` is 28, and white text

#### Scenario: Monochrome highlight
- **WHEN** `selection-style` is `monochrome` on dark glass
- **THEN** the selected button has a light fill, with dark text above 0.45 alpha and white text below it

#### Scenario: System accent highlight
- **WHEN** `selection-style` is `system-accent` on dark glass
- **THEN** the selected button uses GNOME's system accent colour, at alpha 0.75 when `picker-button-opacity` is 28, with the accent foreground colour for text

#### Scenario: Highlight on light glass
- **WHEN** the picker is light glass
- **THEN** `glass` and `monochrome` use a flat dark `#1c1c1e` fill, fainter than their fill on dark glass, with white text once it is above 0.67 alpha and never fainter than 0.08 alpha, so the selection always shows, and `moji-gradient` and `system-accent` keep their colours, with `moji-gradient` always having dark text and `system-accent` dark text up to 0.95 alpha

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
- **THEN** the pill slides to the new variant over 260 ms in one go, stretching like a drop on the way and settling with a slight wobble, and it never leaves the bar

#### Scenario: Disappear
- **WHEN** the picker closes
- **THEN** it fades out over 120 ms, and its blur and variant buttons are removed only after the fade ends

#### Scenario: Animations disabled
- **WHEN** GNOME's enable-animations setting is off
- **THEN** the picker appears and disappears without animation

#### Scenario: Typing is not delayed
- **WHEN** the picker closes or a variant is chosen during an animation
- **THEN** the character is typed at once and the next key is not held back by the fade
