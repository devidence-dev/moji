import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as mojiAppearance from '../src/core/appearance.js';
import * as mojiTokens from '../src/ui/tokens.js';

// moji copies design values by hand from its sibling repo mirx. These tests fail when the shared values drift.
const here = dirname(fileURLToPath(import.meta.url));
const mojiRoot = resolve(here, '..');
const mirxRoot = resolve(mojiRoot, '..', 'mirx');
const mirxTokensPath = join(mirxRoot, 'src', 'ui', 'tokens.js');
const mirxToolbarModelPath = join(mirxRoot, 'src', 'ui', 'toolbarModel.js');

const skipReason = existsSync(mirxTokensPath) ? false : `mirx not found at ${mirxRoot} (expected in CI)`;

async function loadMirx() {
    const tokens = await import(mirxTokensPath);
    const toolbarModel = await import(mirxToolbarModelPath);
    return { tokens, toolbarModel };
}

test('blur radius matches mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.equal(mojiTokens.BLUR_RADIUS, tokens.BLUR_RADIUS);
});

test('white glass-top and glass-border alphas match mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.equal(mojiTokens.WHITE_ALPHAS.glassTop, tokens.WHITE_ALPHAS.glassTop);
    assert.equal(mojiTokens.WHITE_ALPHAS.glassBorder, tokens.WHITE_ALPHAS.glassBorder);
});

test('control border alpha matches mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.equal(mojiTokens.WHITE_BORDER_ALPHA, tokens.WHITE_BORDER_ALPHA);
    assert.equal(mojiTokens.WHITE_BORDER_ALPHA, tokens.WHITE_ALPHAS.controlBorder);
});

test('glass tint matches mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.deepEqual({ ...mojiTokens.GLASS_TINT }, { ...tokens.GLASS_TINT });
});

test('default translucency matches mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.equal(mojiAppearance.DEFAULT_PICKER_TRANSLUCENCY, tokens.DEFAULT_TRANSLUCENCY);
});

test('default button opacity matches mirx', { skip: skipReason }, async () => {
    const { tokens } = await loadMirx();
    assert.equal(mojiAppearance.DEFAULT_PICKER_BUTTON_OPACITY, tokens.DEFAULT_BUTTON_OPACITY);
});

test('glassBrightness matches mirx at 0, 80 and 100', { skip: skipReason }, async () => {
    const { toolbarModel } = await loadMirx();
    for (const translucency of [0, 80, 100]) {
        assert.equal(
            mojiAppearance.glassBrightness(translucency),
            toolbarModel.glassBrightness(translucency),
            `glassBrightness(${translucency}) drifted`,
        );
    }
});
