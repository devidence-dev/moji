import assert from 'node:assert/strict';
import test from 'node:test';
import { buildKeyEvent } from '../src/core/keyEvent.js';

// Plain values mirroring Clutter/XKB constants.
const KEY_ESCAPE = 0xff1b;
const KEY_LEFT = 0xff51;
const KEY_RETURN = 0xff0d;
const KEY_SHIFT_L = 0xffe1;
const KEY_CONTROL_L = 0xffe3;
const KEY_1 = 0x31;
const KEY_EXCLAM = 0x21;
const KEY_A = 0x61;

const SHIFT_MASK = 1 << 0;
const CONTROL_MASK = 1 << 2;
const ALLOWED_MODIFIER_MASK = SHIFT_MASK | (1 << 1);

const SPECIAL_KEYS = new Map([
    [KEY_ESCAPE, 'Escape'],
    [KEY_LEFT, 'Left'],
    [KEY_RETURN, 'Enter'],
]);
const MODIFIER_KEYS = new Set([KEY_SHIFT_L, KEY_CONTROL_L]);

function build(overrides = {}) {
    return buildKeyEvent({
        type: 'press',
        keyId: 0,
        unicode: 0,
        keySymbol: 0,
        flagsRepeated: false,
        state: 0,
        specialKeys: SPECIAL_KEYS,
        modifierKeySymbols: MODIFIER_KEYS,
        allowedModifierMask: ALLOWED_MODIFIER_MASK,
        ...overrides,
    });
}

test('Shift+1 on number-row keycode 10 yields picker digit 1 and the shifted character', () => {
    const event = build({ keyId: 10, unicode: KEY_EXCLAM, keySymbol: KEY_1, state: SHIFT_MASK });

    assert.equal(event.pickerDigit, 1);
    assert.equal(event.character, '!');
    assert.equal(event.modifiersEligible, true);
});

test('Ctrl in the state makes modifiersEligible false', () => {
    const event = build({ keyId: 10, unicode: KEY_1, keySymbol: KEY_1, state: CONTROL_MASK });

    assert.equal(event.modifiersEligible, false);
});

test('repeat flag is reported as isRepeat', () => {
    assert.equal(build({ flagsRepeated: true }).isRepeat, true);
    assert.equal(build({ flagsRepeated: false }).isRepeat, false);
});

test('modifier keysym sets isModifier, other keysyms do not', () => {
    assert.equal(build({ keySymbol: KEY_SHIFT_L }).isModifier, true);
    assert.equal(build({ keySymbol: KEY_A }).isModifier, false);
});

test('special keysyms map to names, unknown keysyms map to null', () => {
    assert.equal(build({ keySymbol: KEY_ESCAPE }).specialKey, 'Escape');
    assert.equal(build({ keySymbol: KEY_LEFT }).specialKey, 'Left');
    assert.equal(build({ keySymbol: KEY_RETURN }).specialKey, 'Enter');
    assert.equal(build({ keySymbol: KEY_A }).specialKey, null);
});

test('non-character keysym gives character null and no picker digit', () => {
    const event = build({ keyId: 113, unicode: 0, keySymbol: KEY_LEFT });

    assert.equal(event.character, null);
    assert.equal(event.pickerDigit, null);
});

test('type and keyId are passed through unchanged', () => {
    const event = build({ type: 'release', keyId: 38, unicode: KEY_A, keySymbol: KEY_A });

    assert.equal(event.type, 'release');
    assert.equal(event.keyId, 38);
    assert.equal(event.character, 'a');
    assert.equal(event.pickerDigit, null);
});
