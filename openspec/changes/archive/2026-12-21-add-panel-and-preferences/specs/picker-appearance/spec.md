# Spec Delta

## Purpose

Updates picker appearance requirements so the selected variant highlight supports the Moji gradient (default), theme-aware monochrome, or GNOME's system accent colour.

## MODIFIED Requirements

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
