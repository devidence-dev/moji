// Adapted from mirx 0.2.0 (src/ui/tokens.js); keep in sync by hand.
export const CORNER_RADIUS = 22;
export const BLUR_RADIUS = 12;
export const WHITE_ALPHAS = Object.freeze({
    glassTop: 0.12,
    glassBorder: 0.24,
});
export const GLASS_TINT = Object.freeze({ r: 20, g: 10, b: 30, a: 0.12 });

export const WHITE_RGB = Object.freeze([255, 255, 255]);
export const MOJI_CYAN = Object.freeze([19, 217, 229]);
export const MOJI_BLUE = Object.freeze([22, 79, 239]);
export const MONO_FILL = Object.freeze([246, 245, 244]);
export const DARK_TEXT = Object.freeze([28, 28, 30]);
export const HC_DARK = Object.freeze([17, 17, 17]);
export const FALLBACK_ACCENT = Object.freeze([53, 132, 228]);
export const HC_PREVIEW_BG = Object.freeze([0, 0, 0]);

export const INDEX_SELECTED_ALPHA = 0.92;
export const INDEX_HC_ALPHA = 0.9;
export const INDEX_ALPHA = 0.86;

// Base picker dimensions at scale 100; computePickerMetrics multiplies these by the scale factor.
// Selected button: white ring and top-to-bottom fill (design review 2026-12-21).
export const SELECTED_BORDER_ALPHA = 0.4;
export const SELECTED_BORDER_PX = 2;
export const GLASS_HIGHLIGHT = Object.freeze({ top: 0.93, bottom: 0.46 });

export const PICKER_SIZES = Object.freeze({
    paddingV: 6,
    paddingH: 6,
    spacing: 2,
    buttonWidth: 46,
    buttonHeight: 60,
    buttonRadius: 16,
    itemSpacing: 0,
    charFontPx: 24,
    indexFontPx: 12,
});
