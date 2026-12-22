// Started from mirx 0.2.0 (src/ui/toolbarPreview.js); its glass look now differs from mirx on purpose.
import Cairo from 'cairo';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';
import { computePickerMetrics, glassBrightness, highlightAlpha, selectedTextIsDark } from '../core/appearance.js';
import {
    DARK_TEXT,
    FALLBACK_ACCENT,
    GLASS_BRIGHT_EDGE,
    GLASS_CAP,
    GLASS_EDGE_END,
    GLASS_EDGE_GAIN,
    GLASS_HIGHLIGHT,
    GLASS_LIFT,
    GLASS_SIDE_SHADE,
    HC_DARK,
    HC_PREVIEW_BG,
    INDEX_ALPHA,
    INDEX_HC_ALPHA,
    INDEX_SELECTED_ALPHA,
    MOJI_BLUE,
    MOJI_CYAN,
    MONO_FILL,
    SELECTED_BORDER_ALPHA,
    SELECTED_BORDER_PX,
    WHITE_RGB,
} from '../core/tokens.js';

const SAMPLE_VARIANTS = ['ú', 'ü', 'ù', 'û'];
const PREVIEW_HEIGHT = 170;

// Cairo wants 0..1 components; tokens hold 0..255 RGB.
const rgba = (rgb, a = 1) => [...rgb.map((c) => c / 255), a];
const WHITE = rgba(WHITE_RGB);

function rounded(cr, x, y, w, h, radius) {
    const r = Math.min(radius, w / 2, h / 2);
    cr.newSubPath();
    cr.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    cr.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    cr.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    cr.arc(x + r, y + r, r, Math.PI, (3 * Math.PI) / 2);
    cr.closePath();
}

function fillRounded(cr, x, y, w, h, radius, color) {
    rounded(cr, x, y, w, h, radius);
    cr.setSourceRGBA(...color);
    cr.fill();
}

function strokeRounded(cr, x, y, w, h, radius, color, lineWidth = 1) {
    const half = lineWidth / 2;
    rounded(cr, x + half, y + half, w - lineWidth, h - lineWidth, radius);
    cr.setSourceRGBA(...color);
    cr.setLineWidth(lineWidth);
    cr.stroke();
}

// Synthetic wallpaper matching mirx's preview. Smooth colour transitions give
// a sense of the dark glass surface without requiring desktop access.
function drawBackdrop(cr, width, height) {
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

function drawGlassSelectedButton(cr, x, y, w, h, r, state, alpha) {
    if (state.highContrast) {
        fillRounded(cr, x, y, w, h, r, WHITE);
        strokeRounded(cr, x, y, w, h, r, WHITE);
        return { charColor: rgba(HC_DARK), indexColor: rgba(HC_DARK) };
    }
    const fill = new Cairo.LinearGradient(x, y, x, y + h);
    fill.addColorStopRGBA(0, ...rgba(WHITE_RGB, alpha * GLASS_HIGHLIGHT.top));
    fill.addColorStopRGBA(1, ...rgba(WHITE_RGB, alpha * GLASS_HIGHLIGHT.bottom));
    rounded(cr, x, y, w, h, r);
    cr.setSource(fill);
    cr.fill();
    if (selectedTextIsDark('glass', alpha)) {
        return { charColor: rgba(DARK_TEXT), indexColor: rgba(DARK_TEXT) };
    }
    return { charColor: WHITE, indexColor: rgba(WHITE_RGB, INDEX_SELECTED_ALPHA) };
}

function drawMonochromeSelectedButton(cr, x, y, w, h, r, highContrast, alpha) {
    if (highContrast) {
        fillRounded(cr, x, y, w, h, r, WHITE);
        return { charColor: rgba(HC_DARK), indexColor: rgba(HC_DARK) };
    }
    fillRounded(cr, x, y, w, h, r, rgba(MONO_FILL, alpha));
    const text = selectedTextIsDark('monochrome', alpha) ? rgba(DARK_TEXT) : WHITE;
    return { charColor: text, indexColor: text };
}

function drawSelectedButton(cr, x, y, w, h, r, state) {
    const { selectionStyle, highContrast, accentRgb } = state;
    const alpha = highlightAlpha(selectionStyle, state.buttonOpacity);

    if (selectionStyle === 'moji-gradient') {
        const strength = highContrast ? 1 : alpha;
        const grad = new Cairo.LinearGradient(x, y + h / 2, x + w, y + h / 2);
        grad.addColorStopRGBA(0, ...rgba(MOJI_CYAN, strength));
        grad.addColorStopRGBA(1, ...rgba(MOJI_BLUE, strength));
        rounded(cr, x, y, w, h, r);
        cr.setSource(grad);
        cr.fill();
        if (highContrast) strokeRounded(cr, x, y, w, h, r, WHITE);
        return { charColor: WHITE, indexColor: rgba(WHITE_RGB, INDEX_SELECTED_ALPHA) };
    }

    if (selectionStyle === 'monochrome') {
        return drawMonochromeSelectedButton(cr, x, y, w, h, r, highContrast, alpha);
    }

    if (selectionStyle === 'system-accent') {
        const [ar, ag, ab] = accentRgb ?? rgba(FALLBACK_ACCENT);
        fillRounded(cr, x, y, w, h, r, [ar, ag, ab, highContrast ? 1 : alpha]);
        return { charColor: WHITE, indexColor: rgba(WHITE_RGB, INDEX_SELECTED_ALPHA) };
    }

    return drawGlassSelectedButton(cr, x, y, w, h, r, state, alpha);
}

// Vertical gradient mirrored top/bottom; stops are [distance from the edge in px, alpha].
function setMirroredGradient(cr, x, y, height, color, stops) {
    const gradient = new Cairo.LinearGradient(x, y, x, y + height);
    for (const [offset, alpha] of stops) {
        gradient.addColorStopRGBA(offset / height, ...rgba(color, alpha));
        gradient.addColorStopRGBA(1 - offset / height, ...rgba(color, alpha));
    }
    cr.setSource(gradient);
}

// Shader edge gain: min(1, GAIN * luminance) of the lifted glass, with the luminance scaled by GLASS_CAP * brightness.
const edgeGain = (translucency) =>
    Math.min(1, GLASS_EDGE_GAIN * (GLASS_LIFT + (1 - GLASS_LIFT) * GLASS_CAP * glassBrightness(translucency)));

// Horizontal alpha mask: the white light is GLASS_EDGE_END * k at the ends, rising to k by 1.5 radii in.
// It drops to GLASS_BRIGHT_EDGE on the right, where the preview backdrop is bright.
function edgeEndMask(x, w, r, k) {
    const a = 0.5 * r;
    const b = 1.5 * r;
    const gradient = new Cairo.LinearGradient(x, 0, x + w, 0);
    const stops = [
        [0, k * GLASS_EDGE_END],
        [a, k * GLASS_EDGE_END],
        [b, k],
        [w - b, k * GLASS_BRIGHT_EDGE],
        [w - a, k * GLASS_BRIGHT_EDGE * GLASS_EDGE_END],
        [w, k * GLASS_BRIGHT_EDGE * GLASS_EDGE_END],
    ];
    for (const [dist, alpha] of stops) {
        gradient.addColorStopRGBA(dist / w, 1, 1, 1, alpha);
    }
    return gradient;
}

// Same edge as the Shell shader: white on top and bottom, dark at the sides, blending along the corners.
function drawGlassEdge(cr, x, y, w, h, r, lightMask) {
    const strokeEdge = (color, stops) => {
        setMirroredGradient(cr, x, y, h, color, stops);
        rounded(cr, x + 0.5, y + 0.5, w - 1, h - 1, r - 0.5);
        cr.setLineWidth(1);
        cr.stroke();
    };
    const dark = [0, 0.75, 1].map((k, i) => [(i * r) / 2, k * GLASS_SIDE_SHADE]);
    const light = [1, 0.25, 0].map((k, i) => [(i * r) / 2, k]);
    const darkMask = new Cairo.LinearGradient(x, 0, x + w, 0);
    darkMask.addColorStopRGBA(0, 0, 0, 0, 1);
    darkMask.addColorStopRGBA(1, 0, 0, 0, GLASS_BRIGHT_EDGE);
    cr.pushGroup();
    strokeEdge([0, 0, 0], dark);
    cr.popGroupToSource();
    cr.mask(darkMask);
    cr.pushGroup();
    strokeEdge(WHITE_RGB, light);
    cr.popGroupToSource();
    cr.mask(lightMask);
}

function drawPill(cr, width, height, state) {
    const metrics = computePickerMetrics(state.scale);
    const count = SAMPLE_VARIANTS.length;
    const pillWidth =
        2 * metrics.panelPaddingHPx + count * metrics.buttonWidthPx + (count - 1) * metrics.panelSpacingPx;
    const pillHeight = 2 * metrics.panelPaddingVPx + metrics.buttonHeightPx;
    const x = (width - pillWidth) / 2;
    const y = (height - pillHeight) / 2;
    const r = Math.min(metrics.panelRadiusPx, pillWidth / 2, pillHeight / 2);

    if (state.highContrast) {
        fillRounded(cr, x, y, pillWidth, pillHeight, r, rgba(HC_DARK));
        strokeRounded(cr, x, y, pillWidth, pillHeight, r, WHITE, 2);
    } else {
        // Soft concentric shadow approximating St's box-shadow: 0 4px 14px rgba(0,0,0,0.18).
        for (let d = 12; d > 0; d -= 1) {
            fillRounded(cr, x - d, y + 4 - d, pillWidth + 2 * d, pillHeight + 2 * d, r + d, [0, 0, 0, 0.008]);
        }
        cr.save();
        rounded(cr, x, y, pillWidth, pillHeight, r);
        cr.clip();
        drawBackdrop(cr, width, height);
        // The preview scales its bright backdrop by GLASS_CAP * brightness (the shader caps instead), so translucency still changes it above 55%.
        cr.setSourceRGBA(0, 0, 0, 1 - GLASS_CAP * glassBrightness(state.translucency));
        cr.paint();
        cr.setSourceRGBA(...rgba(WHITE_RGB, GLASS_LIFT));
        cr.paint();
        const lightMask = edgeEndMask(x, pillWidth, r, edgeGain(state.translucency));
        cr.pushGroup();
        setMirroredGradient(cr, x, y, pillHeight, WHITE_RGB, [
            [0, 0.35],
            [4, 0.17],
            [10, 0],
        ]);
        cr.paint();
        cr.popGroupToSource();
        cr.mask(lightMask);
        cr.restore();
        drawGlassEdge(cr, x, y, pillWidth, pillHeight, r, lightMask);
    }

    const unselectedIndexColor = rgba(WHITE_RGB, state.highContrast ? INDEX_HC_ALPHA : INDEX_ALPHA);
    let btnX = x + metrics.panelPaddingHPx;
    const btnY = y + metrics.panelPaddingVPx;

    for (let i = 0; i < count; i += 1) {
        const selected = i === 0;
        const colors = selected
            ? drawSelectedButton(
                  cr,
                  btnX,
                  btnY,
                  metrics.buttonWidthPx,
                  metrics.buttonHeightPx,
                  metrics.buttonRadiusPx,
                  state,
              )
            : { charColor: rgba(WHITE_RGB, state.highContrast ? 1 : 0.84), indexColor: unselectedIndexColor };
        if (selected && !state.highContrast) {
            const ring = rgba(WHITE_RGB, SELECTED_BORDER_ALPHA);
            const radius = metrics.buttonRadiusPx;
            strokeRounded(
                cr,
                btnX,
                btnY,
                metrics.buttonWidthPx,
                metrics.buttonHeightPx,
                radius,
                ring,
                SELECTED_BORDER_PX,
            );
        }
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
    rounded(cr, 0, 0, width, height, 12);
    cr.clip();
    if (state.highContrast) {
        cr.setSourceRGBA(...rgba(HC_PREVIEW_BG));
        cr.rectangle(0, 0, width, height);
        cr.fill();
        strokeRounded(cr, 0, 0, width, height, 12, WHITE, 1);
    } else {
        drawBackdrop(cr, width, height);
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
