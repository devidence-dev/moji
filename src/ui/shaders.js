// Started from mirx 0.2.0 (src/ui/shaders.js); its glass look now differs from mirx on purpose.
// Rounded glass: offscreen padding uniforms (spike), plus edge refraction, richer colour and an edge light.
import { GLASS_CAP, GLASS_EDGE_END, GLASS_EDGE_GAIN, GLASS_LIFT, GLASS_SIDE_SHADE } from '../core/tokens.js';

export const ROUNDED_MASK_DECLARATIONS =
    'uniform sampler2D tex; uniform vec2 textureSize; uniform vec2 contentOffset; uniform vec2 extent; uniform float radius; uniform float px; uniform float dim; uniform float aa;';

// Within 20 px of the edge the backdrop is sampled further inward, like light bent by a thick rim.
export const ROUNDED_MASK_CODE = `vec2 uv = cogl_tex_coord_in[0].xy;
vec2 c = uv * textureSize - contentOffset - extent * 0.5;
vec2 q = abs(c) - (extent * 0.5 - vec2(radius));
float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
vec2 n = max(q.x, q.y) > 0.0 ? sign(c) * normalize(max(q, 0.0) + vec2(1e-5))
    : (q.x > q.y ? vec2(sign(c.x), 0.0) : vec2(0.0, sign(c.y)));
float t = clamp(1.0 + d / (20.0 * px), 0.0, 1.0);
vec3 rgb = texture2D(tex, uv - n * t * t * 26.0 * px / textureSize).rgb;
float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
rgb = clamp(mix(vec3(lum), rgb, 1.7), 0.0, 1.0);
// Light glass: cap bright backdrops so white letters stay readable, then lift evenly towards white.
rgb *= min(1.0, ${GLASS_CAP} / max(dot(rgb, vec3(0.2126, 0.7152, 0.0722)), 0.001));
rgb = mix(rgb, vec3(1.0), ${GLASS_LIFT});
// Edge light measured on Apple glass: top and bottom get a white line and a glow that fades inward; sides get a dark line.
float e = -d / px;
float v = n.y * n.y;
// Over a bright backdrop the white line vanishes and the dark one looks like a bad cut, so drop both; lum is undimmed by the blur brightness.
float edge = 1.0 - smoothstep(0.35, 0.65, lum / max(dim, 0.05));
// White light fades within 1.5 radii of each end and is weaker over dark glass; the dark line keeps v.
float ends = extent.x * 0.5 - abs(c.x);
float light = edge * v * mix(${GLASS_EDGE_END}, 1.0, smoothstep(0.5 * radius, 1.5 * radius, ends)) * min(1.0, ${GLASS_EDGE_GAIN} * dot(rgb, vec3(0.2126, 0.7152, 0.0722)));
rgb = mix(rgb, vec3(1.0), light * min(0.35, 0.24 * exp((2.5 - e) / 4.2)));
rgb = mix(rgb, vec3(1.0), light * (1.0 - smoothstep(0.5, 2.5, e)));
rgb *= 1.0 - edge * ${GLASS_SIDE_SHADE} * (1.0 - v) * (1.0 - smoothstep(0.5, 1.5, e));
// aa is one screen pixel in texture pixels, so the curve stays smooth at fractional display scales.
cogl_color_out = vec4(rgb, 1.0) * clamp(0.5 - d / aa, 0.0, 1.0) * cogl_color_in.a;`;
