import assert from 'node:assert/strict';
import test from 'node:test';
import { getSupportedCharacters, getVariants, hasVariants } from '../src/core/characters.js';

test('Spanish lowercase vowels, n, and punctuation map to expected variants', () => {
    assert.deepEqual(getVariants('a'), ['á']);
    assert.deepEqual(getVariants('e'), ['é']);
    assert.deepEqual(getVariants('i'), ['í']);
    assert.deepEqual(getVariants('o'), ['ó']);
    assert.deepEqual(getVariants('u'), ['ú', 'ü']);
    assert.deepEqual(getVariants('n'), ['ñ']);
    assert.deepEqual(getVariants('?'), ['¿']);
    assert.deepEqual(getVariants('!'), ['¡']);
});

test('Spanish uppercase letters map to expected uppercase variants', () => {
    assert.deepEqual(getVariants('A'), ['Á']);
    assert.deepEqual(getVariants('E'), ['É']);
    assert.deepEqual(getVariants('I'), ['Í']);
    assert.deepEqual(getVariants('O'), ['Ó']);
    assert.deepEqual(getVariants('U'), ['Ú', 'Ü']);
    assert.deepEqual(getVariants('N'), ['Ñ']);
});

test('unsupported characters and non-string values return null', () => {
    for (const value of ['b', 'z', '1', ' ', '', 'aa', '@', '€', 'toString', 'constructor', null, undefined, 42]) {
        assert.equal(getVariants(value), null);
        assert.equal(hasVariants(value), false);
    }
});

test('variant arrays are frozen and cannot be mutated by callers', () => {
    const variants = getVariants('u');
    assert.ok(variants !== null);
    assert.equal(Object.isFrozen(variants), true);
    assert.throws(() => {
        variants.push('ù');
    }, TypeError);
});

test('supported characters list matches all 14 Spanish base keys', () => {
    const supported = getSupportedCharacters();
    assert.equal(supported.length, 14);
    assert.equal(Object.isFrozen(supported), true);
    for (const char of supported) {
        assert.equal(hasVariants(char), true);
    }
});
