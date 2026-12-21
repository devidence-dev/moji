import assert from 'node:assert/strict';
import test from 'node:test';
import {
    APPEARANCE_PALETTE,
    computePickerColors,
    computePickerMetrics,
    DEFAULT_PICKER_OPACITY,
    DEFAULT_PICKER_SCALE,
    DEFAULT_SELECTION_OPACITY,
    DEFAULT_SELECTION_STYLE,
    MAX_PICKER_OPACITY,
    MAX_PICKER_SCALE,
    MAX_SELECTION_OPACITY,
    MIN_PICKER_OPACITY,
    MIN_PICKER_SCALE,
    MIN_SELECTION_OPACITY,
    resolvePickerOpacity,
    resolvePickerScale,
    resolveSelectionOpacity,
    resolveSelectionStyle,
    resolveSelectionStyleClass,
    snapSliderValue,
    SELECTION_STYLE_CLASSES,
    SELECTION_STYLES,
} from '../src/core/appearance.js';

test('valid selection styles resolve to their expected keys and CSS classes', () => {
    assert.equal(resolveSelectionStyle('moji-gradient'), 'moji-gradient');
    assert.equal(resolveSelectionStyle('monochrome'), 'monochrome');
    assert.equal(resolveSelectionStyle('system-accent'), 'system-accent');

    assert.equal(resolveSelectionStyleClass('moji-gradient'), 'moji-selection-gradient');
    assert.equal(resolveSelectionStyleClass('monochrome'), 'moji-selection-monochrome');
    assert.equal(resolveSelectionStyleClass('system-accent'), 'moji-selection-system-accent');
});

test('invalid, empty, mistyped, and missing selection styles fall back to moji-gradient', () => {
    const invalidValues = [
        'unknown',
        'gradient',
        '',
        '   ',
        ' moji-gradient ',
        'MOJI-GRADIENT',
        'Monochrome',
        'SYSTEM-ACCENT',
        'toString',
        'constructor',
        null,
        undefined,
        0,
        42,
        true,
        false,
        {},
        ['monochrome'],
    ];

    for (const value of invalidValues) {
        assert.equal(resolveSelectionStyle(value), DEFAULT_SELECTION_STYLE, `style for ${String(value)}`);
        assert.equal(resolveSelectionStyleClass(value), 'moji-selection-gradient', `class for ${String(value)}`);
    }
});

test('exported selection style constants are frozen and aligned', () => {
    assert.equal(DEFAULT_SELECTION_STYLE, 'moji-gradient');
    assert.deepEqual(SELECTION_STYLES, ['moji-gradient', 'monochrome', 'system-accent']);
    assert.deepEqual(SELECTION_STYLE_CLASSES, [
        'moji-selection-gradient',
        'moji-selection-monochrome',
        'moji-selection-system-accent',
    ]);
    assert.equal(Object.isFrozen(SELECTION_STYLES), true);
    assert.equal(Object.isFrozen(SELECTION_STYLE_CLASSES), true);
});

test('resolvePickerScale rounds, clamps, and falls back to default', () => {
    assert.equal(resolvePickerScale(100), 100);
    assert.equal(resolvePickerScale(112.4), 112);
    assert.equal(resolvePickerScale(112.6), 113);
    assert.equal(resolvePickerScale(MIN_PICKER_SCALE), 75);
    assert.equal(resolvePickerScale(MAX_PICKER_SCALE), 150);
    assert.equal(resolvePickerScale(10), MIN_PICKER_SCALE);
    assert.equal(resolvePickerScale(-50), MIN_PICKER_SCALE);
    assert.equal(resolvePickerScale(250), MAX_PICKER_SCALE);

    const invalidValues = [
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        null,
        undefined,
        '100',
        {},
        true,
    ];
    for (const value of invalidValues) {
        assert.equal(resolvePickerScale(value), DEFAULT_PICKER_SCALE, `scale for ${String(value)}`);
    }
});

test('resolvePickerOpacity rounds, clamps, and falls back to default', () => {
    assert.equal(resolvePickerOpacity(75), 75);
    assert.equal(resolvePickerOpacity(60.4), 60);
    assert.equal(resolvePickerOpacity(60.6), 61);
    assert.equal(resolvePickerOpacity(MIN_PICKER_OPACITY), 30);
    assert.equal(resolvePickerOpacity(MAX_PICKER_OPACITY), 100);
    assert.equal(resolvePickerOpacity(5), MIN_PICKER_OPACITY);
    assert.equal(resolvePickerOpacity(-10), MIN_PICKER_OPACITY);
    assert.equal(resolvePickerOpacity(150), MAX_PICKER_OPACITY);

    const invalidValues = [
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        null,
        undefined,
        '75',
        {},
        false,
    ];
    for (const value of invalidValues) {
        assert.equal(resolvePickerOpacity(value), DEFAULT_PICKER_OPACITY, `opacity for ${String(value)}`);
    }
});

test('computePickerMetrics scales dimensions and fonts cleanly', () => {
    assert.deepEqual(computePickerMetrics(100), {
        scale: 100,
        panelPaddingPx: 6,
        panelSpacingPx: 4,
        panelRadiusPx: 10,
        itemMinWidthPx: 34,
        itemPaddingVPx: 4,
        itemPaddingHPx: 8,
        itemRadiusPx: 8,
        itemSpacingPx: 2,
        charFontSizePt: 16,
        indexFontSizePt: 8,
    });

    assert.deepEqual(computePickerMetrics(150), {
        scale: 150,
        panelPaddingPx: 9,
        panelSpacingPx: 6,
        panelRadiusPx: 15,
        itemMinWidthPx: 51,
        itemPaddingVPx: 6,
        itemPaddingHPx: 12,
        itemRadiusPx: 12,
        itemSpacingPx: 3,
        charFontSizePt: 24,
        indexFontSizePt: 12,
    });

    assert.deepEqual(computePickerMetrics(75), {
        scale: 75,
        panelPaddingPx: 5,
        panelSpacingPx: 3,
        panelRadiusPx: 8,
        itemMinWidthPx: 26,
        itemPaddingVPx: 3,
        itemPaddingHPx: 6,
        itemRadiusPx: 6,
        itemSpacingPx: 2,
        charFontSizePt: 12,
        indexFontSizePt: 6,
    });

    assert.deepEqual(computePickerMetrics(10), computePickerMetrics(75));
    assert.deepEqual(computePickerMetrics(250), computePickerMetrics(150));
    assert.deepEqual(computePickerMetrics(Number.NaN), computePickerMetrics(100));
    assert.deepEqual(computePickerMetrics(undefined), computePickerMetrics(100));
});

test('resolveSelectionOpacity rounds, clamps, and falls back to default', () => {
    assert.equal(resolveSelectionOpacity(75), 75);
    assert.equal(resolveSelectionOpacity(45.4), 45);
    assert.equal(resolveSelectionOpacity(45.6), 46);
    assert.equal(resolveSelectionOpacity(MIN_SELECTION_OPACITY), 30);
    assert.equal(resolveSelectionOpacity(MAX_SELECTION_OPACITY), 100);
    assert.equal(resolveSelectionOpacity(10), MIN_SELECTION_OPACITY);
    assert.equal(resolveSelectionOpacity(150), MAX_SELECTION_OPACITY);
    assert.equal(resolveSelectionOpacity(Number.NaN), DEFAULT_SELECTION_OPACITY);
    assert.equal(resolveSelectionOpacity(null), DEFAULT_SELECTION_OPACITY);
    assert.equal(resolveSelectionOpacity(undefined), DEFAULT_SELECTION_OPACITY);
});

test('computePickerColors handles dark, light, high-contrast, independent opacities, and fallbacks', () => {
    assert.deepEqual(computePickerColors({ appearance: 'dark', opacity: 75, selectionOpacity: 75 }), {
        opacity: 75,
        selectionOpacity: 75,
        selectionAlpha: 0.75,
        panelBackground: 'rgba(24, 24, 28, 0.75)',
        gradientStart: 'rgba(19, 217, 229, 0.75)',
        gradientEnd: 'rgba(22, 79, 239, 0.75)',
        monochromeBackground: 'rgba(246, 245, 244, 0.75)',
    });

    assert.deepEqual(computePickerColors({ appearance: 'light', opacity: 40, selectionOpacity: 90 }), {
        opacity: 40,
        selectionOpacity: 90,
        selectionAlpha: 0.9,
        panelBackground: 'rgba(248, 248, 252, 0.4)',
        gradientStart: 'rgba(19, 217, 229, 0.9)',
        gradientEnd: 'rgba(22, 79, 239, 0.9)',
        monochromeBackground: 'rgba(28, 28, 30, 0.9)',
    });

    assert.deepEqual(computePickerColors({ appearance: 'dark', opacity: 90, selectionOpacity: 35 }), {
        opacity: 90,
        selectionOpacity: 35,
        selectionAlpha: 0.35,
        panelBackground: 'rgba(24, 24, 28, 0.9)',
        gradientStart: 'rgba(19, 217, 229, 0.35)',
        gradientEnd: 'rgba(22, 79, 239, 0.35)',
        monochromeBackground: 'rgba(246, 245, 244, 0.35)',
    });

    // High contrast always returns solid opaque colors regardless of opacity inputs.
    assert.deepEqual(computePickerColors({ appearance: 'high-contrast', opacity: 30, selectionOpacity: 30 }), {
        opacity: 100,
        selectionOpacity: 100,
        selectionAlpha: 1,
        panelBackground: '#111111',
        gradientStart: '#13d9e5',
        gradientEnd: '#164fef',
        monochromeBackground: '#ffffff',
    });

    // Clamping and invalid opacity fallbacks default to dark appearance at 75%.
    assert.deepEqual(
        computePickerColors({ appearance: 'dark', opacity: 10, selectionOpacity: 10 }),
        computePickerColors({ appearance: 'dark', opacity: 30, selectionOpacity: 30 }),
    );
    assert.deepEqual(
        computePickerColors({ appearance: 'dark', opacity: 150, selectionOpacity: 150 }),
        computePickerColors({ appearance: 'dark', opacity: 100, selectionOpacity: 100 }),
    );
    assert.deepEqual(
        computePickerColors({ appearance: 'dark', opacity: Number.NaN, selectionOpacity: Number.NaN }),
        computePickerColors({ appearance: 'dark', opacity: 75, selectionOpacity: 75 }),
    );
    assert.deepEqual(
        computePickerColors({ appearance: undefined, opacity: null, selectionOpacity: undefined }),
        computePickerColors({ appearance: 'dark', opacity: 75, selectionOpacity: 75 }),
    );
    assert.deepEqual(
        computePickerColors(),
        computePickerColors({ appearance: 'dark', opacity: 75, selectionOpacity: 75 }),
    );
});

test('appearance palette defines dark, light, and high-contrast modes', () => {
    assert.deepEqual(Object.keys(APPEARANCE_PALETTE).sort(), ['dark', 'high-contrast', 'light']);
    for (const mode of Object.values(APPEARANCE_PALETTE)) {
        assert.equal(Object.isFrozen(mode), true);
        for (const value of Object.values(mode)) {
            assert.equal(typeof value, 'string');
            assert.notEqual(value, '');
        }
    }
    assert.equal(Object.isFrozen(APPEARANCE_PALETTE), true);
});

test('every appearance palette mode defines a non-empty panel border and shadow', () => {
    for (const [mode, palette] of Object.entries(APPEARANCE_PALETTE)) {
        assert.equal(typeof palette.panelBorder, 'string', `${mode} panelBorder`);
        assert.notEqual(palette.panelBorder.trim(), '', `${mode} panelBorder`);
        assert.equal(typeof palette.panelShadow, 'string', `${mode} panelShadow`);
        assert.notEqual(palette.panelShadow.trim(), '', `${mode} panelShadow`);
    }
});

test('snapSliderValue pulls values near the default onto it and otherwise rounds to the step', () => {
    assert.equal(snapSliderValue(97, 100, 5), 100);
    assert.equal(snapSliderValue(103, 100, 5), 100);
    assert.equal(snapSliderValue(96, 100, 5), 95);
    assert.equal(snapSliderValue(104, 100, 5), 105);
    assert.equal(snapSliderValue(30, 75, 5), 30);
    assert.equal(snapSliderValue(74.4, 75, 5), 75);
});
