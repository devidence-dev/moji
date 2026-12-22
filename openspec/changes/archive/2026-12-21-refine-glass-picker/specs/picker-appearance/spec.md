## MODIFIED Requirements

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

## ADDED Requirements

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
