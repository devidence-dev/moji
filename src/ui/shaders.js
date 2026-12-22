// Adapted from mirx 0.2.0 (src/ui/shaders.js); keep in sync by hand.
// Updated with offscreen texture padding uniforms per adopt-glass-picker spike results.
export const ROUNDED_MASK_DECLARATIONS =
    'uniform vec2 textureSize; uniform vec2 contentOffset; uniform vec2 extent; uniform float radius;';

export const ROUNDED_MASK_CODE = `vec2 p = cogl_tex_coord_in[0].xy * textureSize - contentOffset;
vec2 q = abs(p - extent * 0.5) - (extent * 0.5 - vec2(radius));
float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
cogl_color_out *= clamp(0.5 - d, 0.0, 1.0);`;
