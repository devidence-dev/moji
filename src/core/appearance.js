export const DEFAULT_SELECTION_STYLE = 'moji-gradient';

export const DEFAULT_PICKER_SCALE = 100;
export const MIN_PICKER_SCALE = 75;
export const MAX_PICKER_SCALE = 150;

export const DEFAULT_PICKER_OPACITY = 75;
export const MIN_PICKER_OPACITY = 30;
export const MAX_PICKER_OPACITY = 100;

export const DEFAULT_SELECTION_OPACITY = 75;
export const MIN_SELECTION_OPACITY = 30;
export const MAX_SELECTION_OPACITY = 100;

/**
 * Per-mode popup palette. panelBorder/panelShadow are applied by picker.js and prefs.js from this table (single source).
 * unselectedChar/unselectedIndex are only used by the Preferences preview and mirror the .moji-picker-char/.moji-picker-index
 * colours in stylesheet.css (keep in sync by hand).
 */
export const APPEARANCE_PALETTE = Object.freeze({
    dark: Object.freeze({
        panelBorder: '1px solid rgba(255, 255, 255, 0.18)',
        panelShadow: '0 8px 24px rgba(0, 0, 0, 0.42)',
        unselectedChar: '#f6f5f4',
        unselectedIndex: 'rgba(246, 245, 244, 0.65)',
    }),
    light: Object.freeze({
        panelBorder: '1px solid rgba(0, 0, 0, 0.14)',
        panelShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
        unselectedChar: '#1c1c1e',
        unselectedIndex: 'rgba(28, 28, 30, 0.65)',
    }),
    'high-contrast': Object.freeze({
        panelBorder: '2px solid #ffffff',
        panelShadow: '0 4px 12px rgba(0, 0, 0, 0.65)',
        unselectedChar: '#ffffff',
        unselectedIndex: '#f0f0f0',
    }),
});

const SELECTION_STYLE_CLASS_MAP = new Map([
    ['moji-gradient', 'moji-selection-gradient'],
    ['monochrome', 'moji-selection-monochrome'],
    ['system-accent', 'moji-selection-system-accent'],
]);

export const SELECTION_STYLES = Object.freeze([...SELECTION_STYLE_CLASS_MAP.keys()]);

export const SELECTION_STYLE_CLASSES = Object.freeze([...SELECTION_STYLE_CLASS_MAP.values()]);

/**
 * Normalizes a selection-style setting value to a known style key,
 * falling back to DEFAULT_SELECTION_STYLE for any invalid or missing value.
 *
 * @param {string | null | undefined} selectionStyle
 * @returns {'moji-gradient' | 'monochrome' | 'system-accent'}
 */
export function resolveSelectionStyle(selectionStyle) {
    if (typeof selectionStyle !== 'string' || !SELECTION_STYLE_CLASS_MAP.has(selectionStyle)) {
        return DEFAULT_SELECTION_STYLE;
    }
    return selectionStyle;
}

/**
 * Resolves a selection-style setting value to its CSS class name,
 * falling back to the default gradient class for any invalid or missing value.
 *
 * @param {string | null | undefined} selectionStyle
 * @returns {'moji-selection-gradient' | 'moji-selection-monochrome' | 'moji-selection-system-accent'}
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
 * Normalizes a picker-opacity setting value to an integer within [MIN_PICKER_OPACITY, MAX_PICKER_OPACITY],
 * falling back to DEFAULT_PICKER_OPACITY for any non-numeric or non-finite value.
 *
 * @param {number | null | undefined} opacity
 * @returns {number}
 */
export function resolvePickerOpacity(opacity) {
    return clampInt(opacity, MIN_PICKER_OPACITY, MAX_PICKER_OPACITY, DEFAULT_PICKER_OPACITY);
}

/**
 * Normalizes a selection-opacity setting value to an integer within [MIN_SELECTION_OPACITY, MAX_SELECTION_OPACITY],
 * falling back to DEFAULT_SELECTION_OPACITY for any non-numeric or non-finite value.
 *
 * @param {number | null | undefined} opacity
 * @returns {number}
 */
export function resolveSelectionOpacity(opacity) {
    return clampInt(opacity, MIN_SELECTION_OPACITY, MAX_SELECTION_OPACITY, DEFAULT_SELECTION_OPACITY);
}

/**
 * Computes scaled pixel dimensions and font sizes for the popup picker.
 *
 * @param {number | null | undefined} scale
 * @returns {{
 *   scale: number,
 *   panelPaddingPx: number,
 *   panelSpacingPx: number,
 *   panelRadiusPx: number,
 *   itemMinWidthPx: number,
 *   itemPaddingVPx: number,
 *   itemPaddingHPx: number,
 *   itemRadiusPx: number,
 *   itemSpacingPx: number,
 *   charFontSizePt: number,
 *   indexFontSizePt: number,
 * }}
 */
export function computePickerMetrics(scale) {
    const resolvedScale = resolvePickerScale(scale);
    const factor = resolvedScale / 100;

    return {
        scale: resolvedScale,
        panelPaddingPx: Math.round(6 * factor),
        panelSpacingPx: Math.round(4 * factor),
        panelRadiusPx: Math.round(10 * factor),
        itemMinWidthPx: Math.round(34 * factor),
        itemPaddingVPx: Math.round(4 * factor),
        itemPaddingHPx: Math.round(8 * factor),
        itemRadiusPx: Math.round(8 * factor),
        itemSpacingPx: Math.round(2 * factor),
        charFontSizePt: Math.round(16 * factor * 10) / 10,
        indexFontSizePt: Math.round(8 * factor * 10) / 10,
    };
}

/**
 * Computes background and selection highlight colors for the popup picker.
 *
 * @param {{ appearance?: string, opacity?: number | null, selectionOpacity?: number | null }} [options]
 * @returns {{
 *   opacity: number,
 *   selectionOpacity: number,
 *   selectionAlpha: number,
 *   panelBackground: string,
 *   gradientStart: string,
 *   gradientEnd: string,
 *   monochromeBackground: string,
 * }}
 */
export function computePickerColors({ appearance, opacity, selectionOpacity } = {}) {
    if (appearance === 'high-contrast') {
        return {
            opacity: 100,
            selectionOpacity: 100,
            selectionAlpha: 1,
            panelBackground: '#111111',
            gradientStart: '#13d9e5',
            gradientEnd: '#164fef',
            monochromeBackground: '#ffffff',
        };
    }

    const resolvedOpacity = resolvePickerOpacity(opacity);
    const resolvedSelectionOpacity = resolveSelectionOpacity(selectionOpacity ?? resolvedOpacity);
    const bgAlpha = Math.round(resolvedOpacity) / 100;
    const selectionAlpha = Math.round(resolvedSelectionOpacity) / 100;
    const panelBackground = appearance === 'light' ? `rgba(248, 248, 252, ${bgAlpha})` : `rgba(24, 24, 28, ${bgAlpha})`;
    const monochromeBackground =
        appearance === 'light' ? `rgba(28, 28, 30, ${selectionAlpha})` : `rgba(246, 245, 244, ${selectionAlpha})`;

    return {
        opacity: resolvedOpacity,
        selectionOpacity: resolvedSelectionOpacity,
        selectionAlpha,
        panelBackground,
        gradientStart: `rgba(19, 217, 229, ${selectionAlpha})`,
        gradientEnd: `rgba(22, 79, 239, ${selectionAlpha})`,
        monochromeBackground,
    };
}
