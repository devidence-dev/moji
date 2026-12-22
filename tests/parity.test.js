import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as mojiTokens from '../src/ui/tokens.js';

// moji copies design values by hand from its sibling repo mirx. These tests fail when the shared values drift.
const here = dirname(fileURLToPath(import.meta.url));
const mojiRoot = resolve(here, '..');
const mirxRoot = resolve(mojiRoot, '..', 'mirx');
const mirxTokensPath = join(mirxRoot, 'src', 'ui', 'tokens.js');

const skipReason = existsSync(mirxTokensPath) ? false : `mirx not found at ${mirxRoot} (expected in CI)`;

async function loadMirx() {
    const tokens = await import(mirxTokensPath);
    return { tokens };
}

test('white glass-top alpha matches mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.equal(mojiTokens.WHITE_ALPHAS.glassTop, tokens.WHITE_ALPHAS.glassTop);
});

test('glass tint matches mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.deepEqual({ ...mojiTokens.GLASS_TINT }, { ...tokens.GLASS_TINT });
});

// Slider defaults (moji 100 and 15, mirx 80 and 28),
// brightness, blur radius and bar border differ on purpose until mirx adopts moji's glass.
