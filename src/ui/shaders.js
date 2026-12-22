// Started from mirx 0.2.0 (src/ui/shaders.js); its glass look now differs from mirx on purpose.
// Rounded glass: offscreen padding uniforms (spike), plus edge refraction, richer colour and a thin rim.
import {
    BLUR_STEP,
    GLASS_CHROMA,
    GLASS_GAIN,
    GLASS_GLOSS,
    GLASS_LIFT,
    GLASS_RIM,
    GLASS_UNITS,
    LENS_REACH,
    LENS_WIDTH,
    LIGHT_CHROMA,
    LIGHT_GAIN,
    LIGHT_HUE_ROOM,
    LIGHT_RIM,
} from '../core/tokens.js';

// The rim is a round bevel, like the edge of a thick lens: flat glass in the middle, and near the edge light bends more and
// more, so a thin band shows the inside of the bar again, squeezed and mirrored.
export const ROUNDED_MASK_DECLARATIONS = `uniform sampler2D tex; uniform vec2 textureSize; uniform vec2 contentOffset; uniform vec2 extent; uniform float radius; uniform float dim; uniform float aa; uniform float veil; uniform float contrast;
vec2 cornerOffset(vec2 c) {
    return abs(c) - (extent * 0.5 - vec2(radius));
}
float edgeDistance(vec2 q) {
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}
vec2 edgeNormal(vec2 c, vec2 q) {
    return max(q.x, q.y) > 0.0 ? sign(c) * normalize(max(q, 0.0) + vec2(1e-5))
        : (q.x > q.y ? vec2(sign(c.x), 0.0) : vec2(0.0, sign(c.y)));
}
vec3 backdrop(vec2 c) {
    // A one-letter bar is narrower than the lens reaches, so stay inside it.
    vec2 p = clamp(c, vec2(0.5) - extent * 0.5, extent * 0.5 - vec2(0.5));
    return texture2D(tex, (p + extent * 0.5 + contentOffset) / textureSize).rgb;
}`;

// Every length is a share of the bar's height, so the glass looks the same at any popup size, display scale or resolution.
export const ROUNDED_MASK_CODE = `vec2 c = cogl_tex_coord_in[0].xy * textureSize - contentOffset - extent * 0.5;
float u = extent.y / ${GLASS_UNITS}.0;
vec2 q = cornerOffset(c);
float d = edgeDistance(q);
vec2 n = edgeNormal(c, q);
float x = clamp(1.0 + d / (${LENS_WIDTH} * extent.y), 0.0, 1.0);
vec2 bent = c - n * (1.0 - sqrt(1.0 - x * x)) * ${LENS_REACH} * extent.y;
// Blurred before the bend, as on iOS: what the bevel squeezes keeps its strength instead of fading.
vec3 rgb = vec3(0.0);
float weights = 0.0;
float blurStep = ${BLUR_STEP} * u;
for (int i = -3; i <= 3; i++) {
    for (int j = -3; j <= 3; j++) {
        vec2 o = vec2(float(i), float(j));
        float w = exp(-0.18 * dot(o, o));
        rgb += w * backdrop(bent + o * blurStep);
        weights += w;
    }
}
rgb *= dim / weights;
float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
vec3 chroma = rgb - lum;
float e = -d / u;
float facing = abs(dot(n, vec2(0.7071)));
if (veil > 0.0) {
// Light glass, for dark letters: a white veil and a bright rim, thin enough for the tint to reach the edge.
float shade = 1.0 - min(lum * ${LIGHT_GAIN}, 1.0);
rgb = vec3(1.0) + (1.0 - veil) * (${LIGHT_CHROMA} * chroma - contrast * shade);
float excess = max(max(rgb.r, max(rgb.g, rgb.b)) - 1.0, 0.0);
rgb = clamp(rgb - min(excess * 0.5, ${LIGHT_HUE_ROOM}), 0.0, 1.0);
rgb = mix(rgb, vec3(1.0), mix(${LIGHT_RIM.min}, ${LIGHT_RIM.max}, facing) * (1.0 - smoothstep(0.3, 1.5, e)));
} else {
// Dark glass, for white letters: brightness and colour are squeezed apart, over a near-black body with a rim lit along one diagonal.
float high = max(rgb.r, max(rgb.g, rgb.b));
float vivid = smoothstep(0.3, 1.0, (high - min(rgb.r, min(rgb.g, rgb.b))) / max(high, 0.001));
chroma *= mix(float(${GLASS_CHROMA.grey}), ${GLASS_CHROMA.vivid}, vivid) / (1.0 + ${GLASS_CHROMA.limit}.0 * length(chroma));
float gloss = ${GLASS_GLOSS.reflection} * x;
rgb = vec3(${GLASS_LIFT} + ${GLASS_GAIN} * (1.0 + gloss) * lum / (1.0 + 0.5 * lum)) + chroma * (1.0 + 0.5 * gloss) + ${GLASS_GLOSS.sheen} * x * x * x * facing;
// The rim takes its colour from what is right under it, not from what the bevel shows.
float rim = 1.0 - smoothstep(0.0, 2.0, e);
vec3 under = backdrop(c) * dim;
under -= dot(under, vec3(0.2126, 0.7152, 0.0722));
rgb = mix(rgb, vec3(1.0), mix(${GLASS_RIM.min}, ${GLASS_RIM.max}, pow(facing, 0.7)) * rim) + rim * under / (1.0 + 3.0 * length(under));
rgb = clamp(rgb, 0.0, 1.0);
}
// aa is one screen pixel in texture pixels, so the curve stays smooth at fractional display scales.
cogl_color_out = vec4(rgb, 1.0) * clamp(0.5 - d / aa, 0.0, 1.0) * cogl_color_in.a;`;
