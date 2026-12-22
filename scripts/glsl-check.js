// Compiles the glass shader with glslangValidator: in the Shell a broken one only logs an error.
import { spawnSync } from 'node:child_process';
import { ROUNDED_MASK_CODE, ROUNDED_MASK_DECLARATIONS } from '../src/ui/shaders.js';

// Cogl splices the snippet into its own shader; this mimics what the fragment hook provides.
const source = `#version 110
varying vec4 cogl_color_in;
varying vec4 cogl_tex_coord_in[1];
#define cogl_color_out gl_FragColor
${ROUNDED_MASK_DECLARATIONS}
void main() {
cogl_color_out = cogl_color_in;
${ROUNDED_MASK_CODE}
}
`;

const result = spawnSync('/usr/bin/glslangValidator', ['--stdin', '-S', 'frag'], { input: source, encoding: 'utf8' });
if (result.error) {
    console.error(`glslangValidator is required (package glslang-tools): ${result.error.message}`);
    process.exit(1);
}
if (result.status !== 0) {
    console.error(`${result.stdout}${result.stderr}`);
    process.exit(1);
}
console.log('Glass shader is valid.');
