// Adapted from mirx 0.2.0 (src/ui/shaders.js); keep in sync by hand.
// Rounded glass: offscreen padding uniforms (spike), plus edge refraction and richer colour.
export const ROUNDED_MASK_DECLARATIONS =
    'uniform sampler2D tex; uniform vec2 textureSize; uniform vec2 contentOffset; uniform vec2 extent; uniform float radius; uniform float px;';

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
cogl_color_out = vec4(rgb, 1.0) * clamp(0.5 - d, 0.0, 1.0) * cogl_color_in.a;`;
