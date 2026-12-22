import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DEFAULT_PICKER_SCALE, DEFAULT_PICKER_SHAPE } from '../src/core/appearance.js';
import { PICKER_SHAPES } from '../src/core/tokens.js';

const schemaXml = readFileSync('schemas/org.gnome.shell.extensions.moji.gschema.xml', 'utf8');

function extractKeyBlock(name) {
    const pattern = new RegExp(`<key name="${name}"[^>]*>([\\s\\S]*?)</key>`);
    const match = schemaXml.match(pattern);
    return match ? match[0] : null;
}

test('schema defines expected keys and omits removed opacity keys', () => {
    const keyNames = [...schemaXml.matchAll(/<key name="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(keyNames, [
        'selection-style',
        'selection-ring',
        'picker-shape',
        'picker-scale',
        'picker-translucency',
        'picker-button-opacity',
        'languages',
        'show-panel-indicator',
        'hold-delay-ms',
    ]);
    assert.equal(keyNames.includes('picker-opacity'), false);
    assert.equal(keyNames.includes('selection-opacity'), false);
});

test('selection-style allows glass, moji-gradient, monochrome, and system-accent with glass default', () => {
    const block = extractKeyBlock('selection-style');
    assert.ok(block);
    const choices = [...block.matchAll(/<choice value="([^"]+)"\/>/g)].map((m) => m[1]);
    assert.deepEqual(choices, ['glass', 'moji-gradient', 'monochrome', 'system-accent']);
    assert.match(block, /<default>'glass'<\/default>/);
});

test('picker-translucency and picker-button-opacity have range 0..100 and moji defaults', () => {
    const translucency = extractKeyBlock('picker-translucency');
    assert.ok(translucency);
    assert.match(translucency, /type="i"/);
    assert.match(translucency, /<range min="0" max="100"\/>/);
    assert.match(translucency, /<default>80<\/default>/);

    const buttonOpacity = extractKeyBlock('picker-button-opacity');
    assert.ok(buttonOpacity);
    assert.match(buttonOpacity, /type="i"/);
    assert.match(buttonOpacity, /<range min="0" max="100"\/>/);
    assert.match(buttonOpacity, /<default>15<\/default>/);
});

test('show-panel-indicator summary is updated to Show icon in top bar', () => {
    const indicator = extractKeyBlock('show-panel-indicator');
    assert.ok(indicator);
    assert.match(indicator, /<default>true<\/default>/);
    assert.match(indicator, /<summary>Show icon in top bar<\/summary>/);
});

test('picker-shape allows exactly the shapes the code knows, and the ring and size defaults match', () => {
    const shape = extractKeyBlock('picker-shape');
    const choices = [...shape.matchAll(/<choice value="([^"]+)"\/>/g)].map((m) => m[1]);
    assert.deepEqual(choices, Object.keys(PICKER_SHAPES));
    assert.match(shape, new RegExp(`<default>'${DEFAULT_PICKER_SHAPE}'</default>`));
    assert.match(extractKeyBlock('selection-ring'), /<default>false<\/default>/);
    assert.match(extractKeyBlock('picker-scale'), new RegExp(`<default>${DEFAULT_PICKER_SCALE}</default>`));
});
