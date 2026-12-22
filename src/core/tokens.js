// Started from mirx 0.2.0 (src/ui/tokens.js); its glass look now differs from mirx on purpose.
export const CORNER_RADIUS = 22;
export const BLUR_RADIUS = 12;
// Glass body and edge, shared by the Shell shader and the Preferences preview.
export const GLASS_CAP = 0.55;
export const GLASS_LIFT = 0.16;
export const GLASS_SIDE_SHADE = 0.58;
// Apple's white edge light fades out near the ends of the top and bottom edges (share left at the very end).
export const GLASS_EDGE_END = 0.55;
// Edge light strength per unit of glass luminance: weaker over dark backdrops, full over light ones.
export const GLASS_EDGE_GAIN = 2.3;
// Share of both edge lines kept over a bright backdrop, where full strength makes the outline look cut out.
export const GLASS_BRIGHT_EDGE = 0.25;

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
