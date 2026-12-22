import { CORNER_RADIUS, GLASS_HIGHLIGHT, PICKER_SIZES } from './tokens.js';

export const DEFAULT_SELECTION_STYLE = 'glass';

export const DEFAULT_PICKER_SCALE = 100;
export const MIN_PICKER_SCALE = 75;
export const MAX_PICKER_SCALE = 150;

export const DEFAULT_PICKER_TRANSLUCENCY = 80;
export const MIN_PICKER_TRANSLUCENCY = 0;
export const MAX_PICKER_TRANSLUCENCY = 100;

export const DEFAULT_PICKER_BUTTON_OPACITY = 15;
export const MIN_PICKER_BUTTON_OPACITY = 0;
export const MAX_PICKER_BUTTON_OPACITY = 100;

// Slider reference points: what a given slider value looks like, independent of the defaults.
export const GLASS_REFERENCE_BRIGHTNESS = 0.8;
const REFERENCE_TRANSLUCENCY = 80;
const REFERENCE_BUTTON_OPACITY = 28;

const SELECTION_STYLE_CLASS_MAP = new Map([
    ['glass', 'moji-selection-glass'],
    ['moji-gradient', 'moji-selection-gradient'],
    ['monochrome', 'moji-selection-monochrome'],
    ['system-accent', 'moji-selection-system-accent'],
]);

export const SELECTION_STYLE_CLASSES = Object.freeze([...SELECTION_STYLE_CLASS_MAP.values()]);

/**
 * Normalizes a selection-style setting value to a known style key,
 * falling back to DEFAULT_SELECTION_STYLE for any invalid or missing value.
 *
 * @param {string | null | undefined} selectionStyle
 * @returns {'glass' | 'moji-gradient' | 'monochrome' | 'system-accent'}
 */
export function resolveSelectionStyle(selectionStyle) {
    if (typeof selectionStyle !== 'string' || !SELECTION_STYLE_CLASS_MAP.has(selectionStyle)) {
        return DEFAULT_SELECTION_STYLE;
    }
    return selectionStyle;
}

/**
 * Resolves a selection-style setting value to its CSS class name,
 * falling back to the default glass class for any invalid or missing value.
 *
 * @param {string | null | undefined} selectionStyle
 * @returns {'moji-selection-glass' | 'moji-selection-gradient' | 'moji-selection-monochrome' | 'moji-selection-system-accent'}
 */
export function resolveSelectionStyleClass(selectionStyle) {
    return SELECTION_STYLE_CLASS_MAP.get(resolveSelectionStyle(selectionStyle));
}

/**
 * Rounds a numeric setting to an integer clamped to [min, max]; non-numeric or non-finite values yield fallback.
 *
 * @param {number | null | undefined} value
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 * @returns {number}
 */
function clampInt(value, min, max, fallback) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fallback;
    }
    return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Snaps a raw slider value to the nearest step, with a "detent" that pulls values within
 * `detent` of the default onto the default so it is easy to land on.
 *
 * @param {number} raw
 * @param {number} defaultValue
 * @param {number} step
 * @param {number} [detent]
 * @returns {number}
 */
export function snapSliderValue(raw, defaultValue, step, detent = 3) {
    if (Math.abs(raw - defaultValue) <= detent) return defaultValue;
    return Math.round(raw / step) * step;
}

/**
 * Normalizes a picker-scale setting value to an integer within [MIN_PICKER_SCALE, MAX_PICKER_SCALE],
 * falling back to DEFAULT_PICKER_SCALE for any non-numeric or non-finite value.
 *
 * @param {number | null | undefined} scale
 * @returns {number}
 */
export function resolvePickerScale(scale) {
    return clampInt(scale, MIN_PICKER_SCALE, MAX_PICKER_SCALE, DEFAULT_PICKER_SCALE);
}

/**
 * Normalizes a picker-translucency setting value to an integer within [MIN_PICKER_TRANSLUCENCY, MAX_PICKER_TRANSLUCENCY],
 * falling back to DEFAULT_PICKER_TRANSLUCENCY for any non-numeric or non-finite value.
 *
 * @param {number | null | undefined} translucency
 * @returns {number}
 */
export function resolvePickerTranslucency(translucency) {
    return clampInt(translucency, MIN_PICKER_TRANSLUCENCY, MAX_PICKER_TRANSLUCENCY, DEFAULT_PICKER_TRANSLUCENCY);
}

/**
 * Normalizes a picker-button-opacity setting value to an integer within [MIN_PICKER_BUTTON_OPACITY, MAX_PICKER_BUTTON_OPACITY],
 * falling back to DEFAULT_PICKER_BUTTON_OPACITY for any non-numeric or non-finite value.
 *
 * @param {number | null | undefined} opacity
 * @returns {number}
 */
export function resolvePickerButtonOpacity(opacity) {
    return clampInt(opacity, MIN_PICKER_BUTTON_OPACITY, MAX_PICKER_BUTTON_OPACITY, DEFAULT_PICKER_BUTTON_OPACITY);
}

/**
 * Maps picker-translucency (0..100, default 80) to Shell.BlurEffect brightness.
 * At the default 80, brightness is 0.8; 100 leaves the backdrop undimmed (the shader caps bright ones).
 *
 * @param {number | null | undefined} [translucency]
 * @returns {number}
 */
export function glassBrightness(translucency = DEFAULT_PICKER_TRANSLUCENCY) {
    return GLASS_REFERENCE_BRIGHTNESS * (resolvePickerTranslucency(translucency) / REFERENCE_TRANSLUCENCY);
}

// Highlight alpha at button opacity 0 and at 28, per style. 100 is always solid.
const HIGHLIGHT_ALPHAS = Object.freeze({
    glass: [0, 0.28],
    'moji-gradient': [0.15, 0.75],
    monochrome: [0.15, 1],
    'system-accent': [0.15, 0.75],
});

/**
 * Alpha of the selected button's highlight: "Button highlight" drives all four styles.
 * 28 is each style's designed strength.
 *
 * @param {string | null | undefined} selectionStyle
 * @param {number | null | undefined} [opacity]
 * @returns {number}
 */
export function highlightAlpha(selectionStyle, opacity = DEFAULT_PICKER_BUTTON_OPACITY) {
    const [floor, base] = HIGHLIGHT_ALPHAS[resolveSelectionStyle(selectionStyle)];
    const value = resolvePickerButtonOpacity(opacity);
    const knee = REFERENCE_BUTTON_OPACITY;
    const alpha =
        value <= knee ? floor + ((base - floor) * value) / knee : base + ((1 - base) * (value - knee)) / (100 - knee);
    return Math.round(alpha * 1000) / 1000;
}

/** White text stops being readable on a white fill above this alpha. */
export function needsDarkSelectedText(fillAlpha) {
    return fillAlpha > 0.45;
}

/**
 * Whether the selected letter needs dark text. Only the white-fill styles can; glass uses the top of its gradient, where the letter sits.
 *
 * @param {string | null | undefined} selectionStyle
 * @param {number} alpha highlightAlpha() result for the style
 * @returns {boolean}
 */
export function selectedTextIsDark(selectionStyle, alpha) {
    if (selectionStyle === 'glass') return needsDarkSelectedText(alpha * GLASS_HIGHLIGHT.top);
    if (selectionStyle === 'monochrome') return needsDarkSelectedText(alpha);
    return false;
}

/**
 * Computes scaled pixel dimensions and font sizes for the glass popup picker.
 *
 * @param {number | null | undefined} scale
 * @returns {{
 *   scale: number,
 *   panelPaddingVPx: number,
 *   panelPaddingHPx: number,
 *   panelSpacingPx: number,
 *   panelRadiusPx: number,
 *   buttonWidthPx: number,
 *   buttonHeightPx: number,
 *   buttonRadiusPx: number,
 *   itemSpacingPx: number,
 *   charFontSizePx: number,
 *   indexFontSizePx: number,
 * }}
 */
export function computePickerMetrics(scale) {
    const resolvedScale = resolvePickerScale(scale);
    const factor = resolvedScale / 100;

    return {
        scale: resolvedScale,
        panelPaddingVPx: Math.round(PICKER_SIZES.paddingV * factor),
        panelPaddingHPx: Math.round(PICKER_SIZES.paddingH * factor),
        panelSpacingPx: Math.round(PICKER_SIZES.spacing * factor),
        panelRadiusPx: Math.round(CORNER_RADIUS * factor),
        buttonWidthPx: Math.round(PICKER_SIZES.buttonWidth * factor),
        buttonHeightPx: Math.round(PICKER_SIZES.buttonHeight * factor),
        buttonRadiusPx: Math.round(PICKER_SIZES.buttonRadius * factor),
        itemSpacingPx: Math.round(PICKER_SIZES.itemSpacing * factor),
        charFontSizePx: Math.round(PICKER_SIZES.charFontPx * factor * 10) / 10,
        indexFontSizePx: Math.round(PICKER_SIZES.indexFontPx * factor * 10) / 10,
    };
}
