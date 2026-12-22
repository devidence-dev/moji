// Started from mirx 0.2.0 (src/ui/tokens.js); its glass look now differs from mirx on purpose.
// The glass is drawn like a vector image: its lengths are in units of 1/74 of the bar's height.
export const GLASS_UNITS = 74;
// Same blur on both glasses, as measured on iOS.
export const BLUR_STEP = 0.95;
// Dark glass, measured on iOS: a near-black body with a thin rim. Brightness is squeezed hard, so text
// behind stays faint. Dark saturated colours are boosted, greyish ones are not, and strong colours are held back.
export const GLASS_GAIN = 0.28;
export const GLASS_CHROMA = Object.freeze({ grey: 1, vivid: 3.2, limit: 11 });
export const GLASS_LIFT = 0.1;
// Rim light along one diagonal: brightest at the top left and bottom right corners, weakest at the other two.
// Brighter than on iOS on purpose, so dark glass looks as glossy as light glass.
export const GLASS_RIM = Object.freeze({ min: 0.135, max: 0.45 });
// Gloss on the bevel only, fading out before the letters: how much stronger reflections get, and a soft white sheen.
export const GLASS_GLOSS = Object.freeze({ reflection: 1.125, sheen: 0.075 });
export const LIGHT_RIM = Object.freeze({ min: 0.3, max: 0.85 });
// Lens, as a share of the bar's height: width of the round bevel, and how far inward its outer edge looks.
export const LENS_WIDTH = 0.26;
export const LENS_REACH = 0.81;

// Light glass, used over bright backdrops: a white veil, thicker as translucency drops.
export const LIGHT_BACKDROP_LUMINANCE = 0.5;
// Fitted to six pairs of colours measured outside and inside iOS light glass.
export const LIGHT_GAIN = 1.06;
// Over an almost white page iOS thickens the veil, so black text behind fades; over colours it does not.
export const LIGHT_CONTRAST = Object.freeze({ colour: 0.85, white: 0.28 });
export const LIGHT_CHROMA = 1.75;
// How far a tint may darken to keep its hue instead of clipping; more would hurt the letters.
export const LIGHT_HUE_ROOM = 0.05;
// Weakest fill of the selected button. Light glass never has a ring, and on dark glass the user can turn it off,
// so without this floor nothing would mark the selection.
export const MIN_FILL = 0.08;
// Below 100 % the fill is fainter than on dark glass: 0.08 instead of 0.15 at the default.
export const LIGHT_FILL_POWER = 1.31;

export const WHITE_RGB = Object.freeze([255, 255, 255]);
export const MOJI_CYAN = Object.freeze([19, 217, 229]);
export const MOJI_BLUE = Object.freeze([22, 79, 239]);
export const MONO_FILL = Object.freeze([246, 245, 244]);
export const DARK_TEXT = Object.freeze([14, 14, 16]);
export const DARK_FILL = Object.freeze([28, 28, 30]);
export const HC_DARK = Object.freeze([17, 17, 17]);
export const FALLBACK_ACCENT = Object.freeze([53, 132, 228]);
export const HC_PREVIEW_BG = Object.freeze([0, 0, 0]);

export const INDEX_SELECTED_ALPHA = 0.92;
export const INDEX_HC_ALPHA = 0.9;
export const INDEX_ALPHA = 0.95;
export const CHAR_ALPHA = 0.95;

// Base picker dimensions at scale 100; computePickerMetrics multiplies these by the scale factor.
// Selected button: white ring (design review 2026-12-21) and flat fill, as on iOS.
export const SELECTED_BORDER_ALPHA = 0.4;
export const SELECTED_BORDER_PX = 2;

export const PICKER_SIZES = Object.freeze({
    paddingV: 3,
    paddingH: 3,
    spacing: 2,
    buttonWidth: 50,
    // How far the selected pill reaches past its cell on each side, so it is wider than tall, as on iOS.
    pillOverhang: 13,
    buttonHeight: 56,
    itemSpacing: 0,
    charFontPx: 24,
    indexFontPx: 12,
});

// What each popup shape changes. The panel and button radii differ by the gap between them, so the curves are concentric.
export const PICKER_SHAPES = Object.freeze({
    capsule: Object.freeze({ panelRadius: 32, buttonRadius: 28 }),
    rounded: Object.freeze({ panelRadius: 20, buttonRadius: 16 }),
});
