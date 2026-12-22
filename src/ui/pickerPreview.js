// Started from mirx 0.2.0 (src/ui/toolbarPreview.js); its glass look now differs from mirx on purpose.
import Cairo from 'cairo';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';
import {
    computePickerMetrics,
    darkFillAlpha,
    glassBrightness,
    highlightAlpha,
    lightFillAlpha,
    lightGlassVeil,
    selectedTextIsDark,
} from '../core/appearance.js';
import {
    CHAR_ALPHA,
    DARK_FILL,
    DARK_TEXT,
    FALLBACK_ACCENT,
    GLASS_GAIN,
    GLASS_LIFT,
    GLASS_RIM,
    HC_DARK,
    HC_PREVIEW_BG,
    INDEX_ALPHA,
    INDEX_HC_ALPHA,
    INDEX_SELECTED_ALPHA,
    LIGHT_RIM,
    MOJI_BLUE,
    MOJI_CYAN,
    MONO_FILL,
    SELECTED_BORDER_ALPHA,
    WHITE_RGB,
} from '../core/tokens.js';

const SAMPLE_VARIANTS = ['ú', 'ü', 'ù', 'û'];
const PREVIEW_HEIGHT = 170;

// Cairo wants 0..1 components; tokens hold 0..255 RGB.
const rgba = (rgb, a = 1) => [...rgb.map((c) => c / 255), a];
const WHITE = rgba(WHITE_RGB);

// Shapes are drawn in a box: { x, y, w, h, r }, where r is the corner radius.
function rounded(cr, { x, y, w, h, r: radius }) {
    const r = Math.min(radius, w / 2, h / 2);
    cr.newSubPath();
    cr.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    cr.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    cr.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    cr.arc(x + r, y + r, r, Math.PI, (3 * Math.PI) / 2);
    cr.closePath();
}

function fillRounded(cr, box, color) {
    rounded(cr, box);
    cr.setSourceRGBA(...color);
    cr.fill();
}

function strokeRounded(cr, { x, y, w, h, r }, color, lineWidth = 1) {
    const half = lineWidth / 2;
    rounded(cr, { x: x + half, y: y + half, w: w - lineWidth, h: h - lineWidth, r });
    cr.setSourceRGBA(...color);
    cr.setLineWidth(lineWidth);
    cr.stroke();
}

// Synthetic wallpaper matching mirx's preview. Smooth colour transitions give
// a sense of the glass surface without requiring desktop access. Light glass gets a brighter version.
function drawBackdrop(cr, width, height, light) {
    const gradient = new Cairo.LinearGradient(0, height, width, 0);
    gradient.addColorStopRGBA(0, 0.09, 0.18, 0.35, 1);
    gradient.addColorStopRGBA(0.42, 0.15, 0.56, 0.7, 1);
    gradient.addColorStopRGBA(0.75, 0.83, 0.64, 0.78, 1);
    gradient.addColorStopRGBA(1, 0.98, 0.94, 0.8, 1);
    cr.setSource(gradient);
    cr.rectangle(0, 0, width, height);
    cr.fill();

    const glow = new Cairo.RadialGradient(width * 0.72, height * 0.34, 0, width * 0.72, height * 0.34, width * 0.43);
    glow.addColorStopRGBA(0, 1, 1, 1, 0.9);
    glow.addColorStopRGBA(1, 1, 1, 1, 0);
    cr.setSource(glow);
    cr.rectangle(0, 0, width, height);
    cr.fill();

    if (light) {
        cr.setSourceRGBA(1, 1, 1, 0.6);
        cr.paint();
    }
}

function drawText(cr, label, cx, cy, fontPx, color) {
    const layout = PangoCairo.create_layout(cr);
    layout.set_font_description(Pango.FontDescription.from_string(`Sans Semi-Bold ${fontPx}px`));
    layout.set_text(label, -1);
    const [tw, th] = layout.get_pixel_size();
    cr.setSourceRGBA(...color);
    cr.moveTo(cx - tw / 2, cy - th / 2);
    PangoCairo.show_layout(cr, layout);
}

function drawGlassSelectedButton(cr, box, state, alpha) {
    if (state.highContrast) {
        fillRounded(cr, box, WHITE);
        strokeRounded(cr, box, WHITE);
        return { charColor: rgba(HC_DARK), indexColor: rgba(HC_DARK) };
    }
    fillRounded(cr, box, rgba(WHITE_RGB, state.ring ? alpha : darkFillAlpha(alpha)));
    if (selectedTextIsDark('glass', alpha)) {
        return { charColor: rgba(DARK_TEXT), indexColor: rgba(DARK_TEXT) };
    }
    return { charColor: WHITE, indexColor: rgba(WHITE_RGB, INDEX_SELECTED_ALPHA) };
}

function drawMonochromeSelectedButton(cr, box, highContrast, alpha) {
    if (highContrast) {
        fillRounded(cr, box, WHITE);
        return { charColor: rgba(HC_DARK), indexColor: rgba(HC_DARK) };
    }
    fillRounded(cr, box, rgba(MONO_FILL, alpha));
    const text = selectedTextIsDark('monochrome', alpha) ? rgba(DARK_TEXT) : WHITE;
    return { charColor: text, indexColor: text };
}

// On light glass the letter follows the fill: dark while the fill is weak, white once it is strong.
function lightSelectedColors(selectionStyle, alpha) {
    const text = selectedTextIsDark(selectionStyle, alpha, true) ? rgba(DARK_TEXT) : WHITE;
    return { charColor: text, indexColor: text };
}

function drawGradientSelectedButton(cr, box, state, alpha) {
    const strength = state.highContrast ? 1 : alpha;
    const { x, y, w, h } = box;
    const grad = new Cairo.LinearGradient(x, y + h / 2, x + w, y + h / 2);
    grad.addColorStopRGBA(0, ...rgba(MOJI_CYAN, strength));
    grad.addColorStopRGBA(1, ...rgba(MOJI_BLUE, strength));
    rounded(cr, box);
    cr.setSource(grad);
    cr.fill();
    if (state.highContrast) strokeRounded(cr, box, WHITE);
    if (state.lightGlass) return lightSelectedColors('moji-gradient', alpha);
    return { charColor: WHITE, indexColor: rgba(WHITE_RGB, INDEX_SELECTED_ALPHA) };
}

function drawAccentSelectedButton(cr, box, state, alpha) {
    const [ar, ag, ab] = state.accentRgb ?? rgba(FALLBACK_ACCENT);
    fillRounded(cr, box, [ar, ag, ab, state.highContrast ? 1 : alpha]);
    if (state.lightGlass) return lightSelectedColors('system-accent', alpha);
    return { charColor: WHITE, indexColor: rgba(WHITE_RGB, INDEX_SELECTED_ALPHA) };
}

function drawSelectedButton(cr, box, state) {
    const { selectionStyle, highContrast, lightGlass } = state;
    const alpha = highlightAlpha(selectionStyle, state.buttonOpacity);
    if (lightGlass && (selectionStyle === 'glass' || selectionStyle === 'monochrome')) {
        fillRounded(cr, box, rgba(DARK_FILL, lightFillAlpha(alpha)));
        return lightSelectedColors(selectionStyle, alpha);
    }
    if (selectionStyle === 'moji-gradient') return drawGradientSelectedButton(cr, box, state, alpha);
    if (selectionStyle === 'monochrome') return drawMonochromeSelectedButton(cr, box, highContrast, alpha);
    if (selectionStyle === 'system-accent') return drawAccentSelectedButton(cr, box, state, alpha);
    return drawGlassSelectedButton(cr, box, state, alpha);
}

// Same as the shader's light glass: a white veil and a bright rim.
function drawLightGlass(cr, box, translucency) {
    cr.setSourceRGBA(...rgba(WHITE_RGB, lightGlassVeil(translucency)));
    cr.paint();
    strokeRounded(cr, box, rgba(WHITE_RGB, LIGHT_RIM.max * Math.SQRT1_2));
}

// Same as the shader's dark glass: a faint backdrop over a near-black body. The preview's rim is even,
// averaging the shader's diagonal light.
function drawDarkGlass(cr, box, translucency) {
    cr.setSourceRGBA(0, 0, 0, 1 - GLASS_GAIN * glassBrightness(translucency));
    cr.paint();
    cr.setSourceRGBA(...rgba(WHITE_RGB, GLASS_LIFT));
    cr.paint();
    strokeRounded(cr, box, rgba(WHITE_RGB, GLASS_RIM.max * Math.SQRT1_2));
}

function unselectedColors({ highContrast, lightGlass }) {
    if (lightGlass) return { charColor: rgba(DARK_TEXT, 0.98), indexColor: rgba(DARK_TEXT, 0.98) };
    return {
        charColor: rgba(WHITE_RGB, highContrast ? 1 : CHAR_ALPHA),
        indexColor: rgba(WHITE_RGB, highContrast ? INDEX_HC_ALPHA : INDEX_ALPHA),
    };
}

// Soft concentric shadow approximating St's box-shadow (glassSurface.js _styleShadow), scaled with the popup:
// 0 3px 16px rgba(0,0,0,0.12) on light glass, 0 4px 14px rgba(0,0,0,0.18) on dark glass. 12 rings.
function drawShadow(cr, { x, y, w, h, r }, scale, lightGlass) {
    const unit = scale / 100;
    const shadowY = (lightGlass ? 3 : 4) * unit;
    const shadowAlpha = lightGlass ? 0.0053 : 0.008;
    for (let ring = 12; ring > 0; ring -= 1) {
        const d = ring * unit;
        const box = { x: x - d, y: y + shadowY - d, w: w + 2 * d, h: h + 2 * d, r: r + d };
        fillRounded(cr, box, [0, 0, 0, shadowAlpha]);
    }
}

function drawPill(cr, width, height, state) {
    const metrics = computePickerMetrics(state.scale, state.shape);
    const count = SAMPLE_VARIANTS.length;
    const barWidth =
        2 * metrics.panelPaddingHPx +
        count * metrics.buttonWidthPx +
        (count - 1) * metrics.panelSpacingPx +
        2 * metrics.pillOverhangPx;
    const barHeight = 2 * metrics.panelPaddingVPx + metrics.buttonHeightPx;
    const bar = {
        x: (width - barWidth) / 2,
        y: (height - barHeight) / 2,
        w: barWidth,
        h: barHeight,
        r: Math.min(metrics.panelRadiusPx, barWidth / 2, barHeight / 2),
    };

    if (state.highContrast) {
        fillRounded(cr, bar, rgba(HC_DARK));
        strokeRounded(cr, bar, WHITE, 2);
    } else {
        drawShadow(cr, bar, metrics.scale, state.lightGlass);
        cr.save();
        rounded(cr, bar);
        cr.clip();
        drawBackdrop(cr, width, height, state.lightGlass);
        const drawGlass = state.lightGlass ? drawLightGlass : drawDarkGlass;
        drawGlass(cr, bar, state.translucency);
        cr.restore();
    }

    let btnX = bar.x + metrics.panelPaddingHPx + metrics.pillOverhangPx;
    const btnY = bar.y + metrics.panelPaddingVPx;
    // The first variant is the selected one.
    const pill = {
        x: btnX - metrics.pillOverhangPx,
        y: btnY,
        w: metrics.buttonWidthPx + 2 * metrics.pillOverhangPx,
        h: metrics.buttonHeightPx,
        r: metrics.buttonRadiusPx,
    };
    const selectedColors = drawSelectedButton(cr, pill, state);
    if (state.ring && !state.highContrast && !state.lightGlass) {
        strokeRounded(cr, pill, rgba(WHITE_RGB, SELECTED_BORDER_ALPHA), metrics.buttonBorderPx);
    }

    for (let i = 0; i < count; i += 1) {
        const colors = i === 0 ? selectedColors : unselectedColors(state);
        const cx = btnX + metrics.buttonWidthPx / 2;
        const charCy = btnY + metrics.buttonHeightPx * 0.38;
        const indexCy = btnY + metrics.buttonHeightPx * 0.76;
        drawText(cr, SAMPLE_VARIANTS[i], cx, charCy, metrics.charFontSizePx, colors.charColor);
        drawText(cr, String(i + 1), cx, indexCy, metrics.indexFontSizePx, colors.indexColor);
        btnX += metrics.buttonWidthPx + metrics.panelSpacingPx;
    }
}

function drawPreview(cr, width, height, state) {
    cr.save();
    const frame = { x: 0, y: 0, w: width, h: height, r: 12 };
    rounded(cr, frame);
    cr.clip();
    if (state.highContrast) {
        cr.setSourceRGBA(...rgba(HC_PREVIEW_BG));
        cr.rectangle(0, 0, width, height);
        cr.fill();
        strokeRounded(cr, frame, WHITE);
    } else {
        drawBackdrop(cr, width, height, state.lightGlass);
    }
    drawPill(cr, width, height, state);
    cr.restore();
}

export function createPickerPreview(initial) {
    const actor = new Gtk.DrawingArea({
        hexpand: true,
        can_focus: false,
        focusable: false,
        content_height: PREVIEW_HEIGHT,
    });
    let state = initial;
    actor.set_draw_func((_area, cr, width, height) => {
        drawPreview(cr, width, height, state);
    });
    const update = (next) => {
        state = next;
        actor.queue_draw();
    };
    return { actor, update };
}
