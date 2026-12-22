import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
    DEFAULT_PICKER_BUTTON_OPACITY,
    DEFAULT_PICKER_SCALE,
    DEFAULT_PICKER_TRANSLUCENCY,
    DEFAULT_SELECTION_STYLE,
    GLASS_REFERENCE_BRIGHTNESS,
    MAX_PICKER_BUTTON_OPACITY,
    MAX_PICKER_SCALE,
    MAX_PICKER_TRANSLUCENCY,
    MIN_PICKER_BUTTON_OPACITY,
    MIN_PICKER_SCALE,
    MIN_PICKER_TRANSLUCENCY,
    SELECTION_STYLE_CLASSES,
    computePickerMetrics,
    darkFillAlpha,
    glassBrightness,
    highlightAlpha,
    lightFillAlpha,
    lightGlassContrast,
    lightGlassVeil,
    needsDarkSelectedText,
    resolvePickerButtonOpacity,
    resolvePickerScale,
    resolvePickerShape,
    resolvePickerTranslucency,
    resolveSelectionStyle,
    resolveSelectionStyleClass,
    selectedTextIsDark,
    snapSliderValue,
} from '../src/core/appearance.js';

function collectJsFiles(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return collectJsFiles(path);
        return entry.name.endsWith('.js') ? [path] : [];
    });
}

test('valid selection styles resolve to their expected keys and CSS classes', () => {
    assert.equal(resolveSelectionStyle('glass'), 'glass');
    assert.equal(resolveSelectionStyle('moji-gradient'), 'moji-gradient');
    assert.equal(resolveSelectionStyle('monochrome'), 'monochrome');
    assert.equal(resolveSelectionStyle('system-accent'), 'system-accent');

    assert.equal(resolveSelectionStyleClass('glass'), 'moji-selection-glass');
    assert.equal(resolveSelectionStyleClass('moji-gradient'), 'moji-selection-gradient');
    assert.equal(resolveSelectionStyleClass('monochrome'), 'moji-selection-monochrome');
    assert.equal(resolveSelectionStyleClass('system-accent'), 'moji-selection-system-accent');
});

test('invalid, empty, mistyped, and missing selection styles fall back to glass', () => {
    const invalidValues = [
        'unknown',
        'gradient',
        '',
        '   ',
        ' glass ',
        'GLASS',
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
        assert.equal(resolveSelectionStyleClass(value), 'moji-selection-glass', `class for ${String(value)}`);
    }
});

test('exported selection style constants are frozen and aligned', () => {
    assert.equal(DEFAULT_SELECTION_STYLE, 'glass');
    assert.equal(GLASS_REFERENCE_BRIGHTNESS, 0.8);
    assert.deepEqual(SELECTION_STYLE_CLASSES, [
        'moji-selection-glass',
        'moji-selection-gradient',
        'moji-selection-monochrome',
        'moji-selection-system-accent',
    ]);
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

    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, null, undefined, '100']) {
        assert.equal(resolvePickerScale(value), DEFAULT_PICKER_SCALE, `scale for ${String(value)}`);
    }
});

test('resolvePickerTranslucency rounds, clamps, and falls back to default 80', () => {
    assert.equal(DEFAULT_PICKER_TRANSLUCENCY, 80);
    assert.equal(MIN_PICKER_TRANSLUCENCY, 0);
    assert.equal(MAX_PICKER_TRANSLUCENCY, 100);
    assert.equal(resolvePickerTranslucency(80), 80);
    assert.equal(resolvePickerTranslucency(60.4), 60);
    assert.equal(resolvePickerTranslucency(60.6), 61);
    assert.equal(resolvePickerTranslucency(0), 0);
    assert.equal(resolvePickerTranslucency(100), 100);
    assert.equal(resolvePickerTranslucency(-10), 0);
    assert.equal(resolvePickerTranslucency(150), 100);

    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, null, undefined, '80', {}]) {
        assert.equal(resolvePickerTranslucency(value), DEFAULT_PICKER_TRANSLUCENCY);
    }
});

test('resolvePickerButtonOpacity rounds, clamps, and falls back to default 15', () => {
    assert.equal(DEFAULT_PICKER_BUTTON_OPACITY, 15);
    assert.equal(MIN_PICKER_BUTTON_OPACITY, 0);
    assert.equal(MAX_PICKER_BUTTON_OPACITY, 100);
    assert.equal(resolvePickerButtonOpacity(28), 28);
    assert.equal(resolvePickerButtonOpacity(45.4), 45);
    assert.equal(resolvePickerButtonOpacity(45.6), 46);
    assert.equal(resolvePickerButtonOpacity(0), 0);
    assert.equal(resolvePickerButtonOpacity(100), 100);
    assert.equal(resolvePickerButtonOpacity(-5), 0);
    assert.equal(resolvePickerButtonOpacity(150), 100);

    for (const value of [Number.NaN, Number.NEGATIVE_INFINITY, null, undefined, '28', false]) {
        assert.equal(resolvePickerButtonOpacity(value), DEFAULT_PICKER_BUTTON_OPACITY);
    }
});

test('glassBrightness maps translucency using 0.8 * translucency / 80', () => {
    assert.equal(glassBrightness(), 0.8);
    assert.equal(glassBrightness(80), 0.8);
    assert.equal(glassBrightness(0), 0);
    assert.equal(glassBrightness(40), 0.4);
    assert.ok(Math.abs(glassBrightness(100) - 1) < 1e-12);
    assert.equal(glassBrightness(-20), 0);
    assert.ok(Math.abs(glassBrightness(140) - 1) < 1e-12);
    assert.equal(glassBrightness(Number.NaN), 0.8);
    assert.equal(glassBrightness(undefined), 0.8);
});

test('highlightAlpha gives each style its designed strength at 28, and fades it at the default 15', () => {
    assert.equal(highlightAlpha('glass', 28), 0.28);
    assert.equal(highlightAlpha('moji-gradient', 28), 0.75);
    assert.equal(highlightAlpha('monochrome', 28), 1);
    assert.equal(highlightAlpha('system-accent', 28), 0.75);
    assert.equal(highlightAlpha('glass'), 0.15);
    assert.equal(highlightAlpha('moji-gradient'), 0.471);
});

test('highlightAlpha moves with button opacity in every style', () => {
    assert.equal(highlightAlpha('glass', 0), 0);
    assert.equal(highlightAlpha('glass', 60), 0.6);
    for (const style of ['moji-gradient', 'monochrome', 'system-accent']) {
        assert.equal(highlightAlpha(style, 0), 0.15);
        assert.ok(highlightAlpha(style, 14) < highlightAlpha(style, 28));
        assert.equal(highlightAlpha(style, 100), 1);
    }
    assert.equal(highlightAlpha('bogus', 150), 1);
});

test('needsDarkSelectedText switches above 0.45 fill alpha', () => {
    assert.equal(needsDarkSelectedText(0.28), false);
    assert.equal(needsDarkSelectedText(0.45), false);
    assert.equal(needsDarkSelectedText(0.46), true);
    assert.equal(needsDarkSelectedText(1), true);
});

test('selectedTextIsDark judges glass at the top of its gradient and only white-fill styles', () => {
    assert.equal(selectedTextIsDark('glass', highlightAlpha('glass', 50)), true);
    assert.equal(selectedTextIsDark('glass', highlightAlpha('glass', 60)), true);
    assert.equal(selectedTextIsDark('glass', highlightAlpha('glass', 28)), false);
    assert.equal(selectedTextIsDark('monochrome', highlightAlpha('monochrome')), true);
    assert.equal(selectedTextIsDark('monochrome', highlightAlpha('monochrome', 0)), false);
    assert.equal(selectedTextIsDark('moji-gradient', 1), false);
    assert.equal(selectedTextIsDark('system-accent', 1), false);
});

test('computePickerMetrics scales the button and panel geometry for 75, 100, and 150', () => {
    assert.deepEqual(computePickerMetrics(100, 'rounded'), {
        scale: 100,
        panelPaddingVPx: 3,
        panelPaddingHPx: 3,
        panelSpacingPx: 2,
        panelRadiusPx: 20,
        buttonWidthPx: 50,
        pillOverhangPx: 13,
        buttonHeightPx: 56,
        buttonRadiusPx: 16,
        buttonBorderPx: 2,
        itemSpacingPx: 0,
        charFontSizePx: 24,
        indexFontSizePx: 12,
    });

    assert.deepEqual(computePickerMetrics(150, 'rounded'), {
        scale: 150,
        panelPaddingVPx: 5,
        panelPaddingHPx: 5,
        panelSpacingPx: 3,
        panelRadiusPx: 30,
        buttonWidthPx: 75,
        pillOverhangPx: 20,
        buttonHeightPx: 84,
        buttonRadiusPx: 24,
        buttonBorderPx: 3,
        itemSpacingPx: 0,
        charFontSizePx: 36,
        indexFontSizePx: 18,
    });

    assert.deepEqual(computePickerMetrics(75, 'rounded'), {
        scale: 75,
        panelPaddingVPx: 2,
        panelPaddingHPx: 2,
        panelSpacingPx: 2,
        panelRadiusPx: 15,
        buttonWidthPx: 38,
        pillOverhangPx: 10,
        buttonHeightPx: 42,
        buttonRadiusPx: 12,
        buttonBorderPx: 2,
        itemSpacingPx: 0,
        charFontSizePx: 18,
        indexFontSizePx: 9,
    });

    assert.deepEqual(computePickerMetrics(10), computePickerMetrics(75));
    assert.deepEqual(computePickerMetrics(250), computePickerMetrics(150));
    assert.deepEqual(computePickerMetrics(Number.NaN), computePickerMetrics(DEFAULT_PICKER_SCALE));
    assert.deepEqual(computePickerMetrics(undefined), computePickerMetrics(DEFAULT_PICKER_SCALE));
});

test('snapSliderValue pulls values near the default onto it and otherwise rounds to the step', () => {
    assert.equal(snapSliderValue(97, 100, 5), 100);
    assert.equal(snapSliderValue(103, 100, 5), 100);
    assert.equal(snapSliderValue(96, 100, 5), 95);
    assert.equal(snapSliderValue(104, 100, 5), 105);
    assert.equal(snapSliderValue(30, 80, 5), 30);
    assert.equal(snapSliderValue(79.4, 80, 5), 80);
});

test('no Mirx GType names exist in src/ or prefs.js', () => {
    const files = [...collectJsFiles('src'), 'prefs.js'];
    for (const file of files) {
        const content = readFileSync(file, 'utf8');
        assert.equal(content.includes("GTypeName: 'Mirx"), false, `${file} contains a Mirx GTypeName`);
    }
});

test('lightGlassVeil is solid white at translucency 0 and never thinner than half', () => {
    assert.equal(lightGlassVeil(0), 1);
    assert.equal(lightGlassVeil(), 0.6);
    assert.equal(lightGlassVeil(100), 0.5);
});

test('on light glass the selected text starts dark and turns light over a strong fill', () => {
    for (const style of ['glass', 'moji-gradient', 'system-accent']) {
        assert.equal(selectedTextIsDark(style, highlightAlpha(style), true), true, style);
    }
    for (const opacity of [29, 60]) {
        for (const style of ['moji-gradient', 'system-accent']) {
            assert.equal(selectedTextIsDark(style, highlightAlpha(style, opacity), true), true, `${style} ${opacity}`);
        }
    }
    assert.equal(selectedTextIsDark('moji-gradient', highlightAlpha('moji-gradient', 100), true), true);
    assert.equal(selectedTextIsDark('system-accent', highlightAlpha('system-accent', 100), true), false);
    assert.equal(selectedTextIsDark('glass', highlightAlpha('glass', 100), true), false);
    assert.equal(selectedTextIsDark('glass', highlightAlpha('glass', 60), true), true);
    assert.equal(selectedTextIsDark('glass', highlightAlpha('glass', 70), true), false);
    assert.equal(selectedTextIsDark('monochrome', highlightAlpha('monochrome'), true), true);
    assert.equal(selectedTextIsDark('monochrome', highlightAlpha('monochrome', 20), true), false);
    assert.equal(selectedTextIsDark('monochrome', highlightAlpha('monochrome', 0), true), true);
});

test('lightFillAlpha is 0.08 at 0, 1 at 1, and about 0.083 at 0.15', () => {
    assert.equal(lightFillAlpha(0), 0.08);
    assert.equal(lightFillAlpha(1), 1);
    assert.ok(Math.abs(lightFillAlpha(0.15) - 0.083) < 0.001);
});

test('darkFillAlpha keeps the minimum fill only when the selection ring is off', () => {
    assert.equal(darkFillAlpha(0, true), 0);
    assert.equal(darkFillAlpha(0, false), 0.08);
    assert.equal(darkFillAlpha(0.15, false), 0.15);
});

test('lightGlassContrast is weakest over a white page and full over colours', () => {
    assert.ok(Math.abs(lightGlassContrast(0.5) - 0.85) < 1e-9);
    assert.ok(Math.abs(lightGlassContrast(0.65) - 0.85) < 1e-9);
    assert.ok(Math.abs(lightGlassContrast(0.75) - 0.565) < 1e-9);
    assert.ok(Math.abs(lightGlassContrast(1) - 0.28) < 1e-9);
});

test('the capsule has fully round ends at every size, and only changes the radii', () => {
    for (const scale of [75, 90, 100, 150]) {
        const capsule = computePickerMetrics(scale, 'capsule');
        const rounded = computePickerMetrics(scale, 'rounded');
        // The panel is at least 1 px taller than this on each side because of its border.
        const half = (capsule.buttonHeightPx + 2 * capsule.panelPaddingVPx) / 2;
        assert.ok(capsule.panelRadiusPx >= half, `panel at ${scale}`);
        assert.ok(Math.abs(capsule.buttonRadiusPx - capsule.buttonHeightPx / 2) <= 0.5, `button at ${scale}`);
        assert.ok(capsule.buttonWidthPx + 2 * capsule.pillOverhangPx > capsule.buttonHeightPx, `pill at ${scale}`);
        const { panelRadiusPx, buttonRadiusPx } = rounded;
        assert.deepEqual({ ...capsule, panelRadiusPx, buttonRadiusPx }, rounded);
    }
});

test('unknown picker shapes fall back to the capsule', () => {
    assert.equal(resolvePickerShape('rounded'), 'rounded');
    for (const value of ['', 'square', 'toString', null, undefined, 1])
        assert.equal(resolvePickerShape(value), 'capsule');
    assert.deepEqual(computePickerMetrics(100), computePickerMetrics(100, 'capsule'));
});
