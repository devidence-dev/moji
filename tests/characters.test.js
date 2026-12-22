import assert from 'node:assert/strict';
import test from 'node:test';
import { getVariants, resolveLanguages, SUPPORTED_LANGUAGES } from '../src/core/characters.js';

const LETTER_BASES = ['a', 'e', 'i', 'o', 'u', 'y', 'c', 'd', 'g', 'k', 'l', 'n', 'r', 's', 't', 'w', 'z'];
const SYMBOL_BASES = ['-', "'", '"', '.', '?', '!', '$', '%', '0'];
const ALL_BASES = [...LETTER_BASES.flatMap((c) => [c, c.toUpperCase()]), ...SYMBOL_BASES];
const ALL_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map(({ code }) => code);

test('default order without languages matches macOS ordering', () => {
    assert.equal(getVariants('a')?.[0], 'à');
    assert.equal(getVariants('u')?.[0], 'û');
    assert.equal(getVariants('e')?.[0], 'è');
    assert.deepEqual(getVariants('u', []), getVariants('u'));
});

test('individual language spot checks prioritize language-specific characters', () => {
    assert.equal(getVariants('a', ['es'])?.[0], 'á');
    assert.deepEqual(getVariants('u', ['es'])?.slice(0, 2), ['ú', 'ü']);
    assert.equal(getVariants('n', ['es'])?.[0], 'ñ');
    assert.equal(getVariants('?', ['es'])?.[0], '¿');
    assert.equal(getVariants('!', ['es'])?.[0], '¡');

    assert.equal(getVariants('e', ['fr'])?.[0], 'é');
    assert.deepEqual(getVariants('a', ['fr'])?.slice(0, 3), ['à', 'â', 'æ']);
    assert.deepEqual(getVariants('o', ['fr'])?.slice(0, 2), ['ô', 'œ']);

    assert.equal(getVariants('s', ['de'])?.[0], 'ß');
    assert.equal(getVariants('S', ['de'])?.[0], 'ẞ');
    assert.equal(getVariants('a', ['de'])?.[0], 'ä');

    assert.deepEqual(getVariants('a', ['pt'])?.slice(0, 4), ['á', 'ã', 'à', 'â']);
    assert.deepEqual(getVariants('o', ['pt'])?.slice(0, 3), ['ó', 'õ', 'ô']);

    assert.deepEqual(getVariants('e', ['it'])?.slice(0, 2), ['è', 'é']);
    assert.deepEqual(getVariants('o', ['it'])?.slice(0, 2), ['ò', 'ó']);

    assert.equal(getVariants('a', ['ca'])?.[0], 'à');
    assert.deepEqual(getVariants('e', ['ca'])?.slice(0, 2), ['é', 'è']);
    assert.deepEqual(getVariants('i', ['ca'])?.slice(0, 2), ['í', 'ï']);
});

test('multiple languages merge in given order without duplicates and cap at 9', () => {
    const esFrA = getVariants('a', ['es', 'fr']);
    assert.deepEqual(esFrA?.slice(0, 4), ['á', 'à', 'â', 'æ']);
    assert.equal(new Set(esFrA).size, esFrA?.length);

    const esFrE = getVariants('e', ['es', 'fr']);
    assert.deepEqual(esFrE?.slice(0, 4), ['é', 'è', 'ê', 'ë']);
    assert.equal(new Set(esFrE).size, esFrE?.length);

    for (const base of ALL_BASES) {
        const combined = getVariants(base, ALL_LANGUAGE_CODES);
        assert.ok(combined && combined.length <= 9, `capped at 9 for ${base}`);
    }
});

test('unknown language codes are ignored and base-only symbols still work', () => {
    assert.deepEqual(getVariants('u', ['xx']), getVariants('u'));
    assert.deepEqual(getVariants('a', ['xx', 'es']), getVariants('a', ['es']));
    assert.equal(getVariants('a', 'es')?.[0], 'à');

    assert.deepEqual(getVariants('-', ['es']), ['–', '—', '•', '·']);
    assert.equal(getVariants('$', ['fr'])?.[0], '€');
    assert.equal(getVariants('0', ['de'])?.[0], '°');
});

test('invariants hold across all base keys and language combinations', () => {
    const configs = [[], ...ALL_LANGUAGE_CODES.map((code) => [code]), ALL_LANGUAGE_CODES];

    for (const languages of configs) {
        for (const base of ALL_BASES) {
            const variants = getVariants(base, languages);
            assert.ok(Array.isArray(variants) && variants.length >= 1, `non-empty for ${base} (${languages})`);
            assert.ok(variants.length <= 9, `at most 9 for ${base} (${languages})`);
            assert.equal(new Set(variants).size, variants.length, `no duplicates for ${base} (${languages})`);
            assert.ok(!variants.includes(base), `does not include base ${base} (${languages})`);
            assert.equal(Object.isFrozen(variants), true, `frozen for ${base} (${languages})`);
        }

        for (const lower of LETTER_BASES) {
            const upper = lower.toUpperCase();
            const lowerVariants = getVariants(lower, languages);
            const upperVariants = getVariants(upper, languages);
            assert.ok(lowerVariants && upperVariants, `pair exists for ${lower}/${upper} (${languages})`);
            assert.equal(
                lowerVariants.length,
                upperVariants.length,
                `pair length for ${lower}/${upper} (${languages})`,
            );
            const expectedUpper = lowerVariants.map((char) => (char === 'ß' ? 'ẞ' : char.toUpperCase()));
            assert.deepEqual(upperVariants, expectedUpper, `uppercase matches for ${lower}/${upper} (${languages})`);
        }
    }
});

test('unsupported characters, picker digits 1-9, navigation keys, and non-strings return null', () => {
    const unsupported = [
        'b',
        'f',
        'h',
        'j',
        'm',
        'p',
        'q',
        'v',
        'x',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        ' ',
        '\n',
        '\r',
        '',
        'aa',
        '@',
        '€',
        'toString',
        'constructor',
        null,
        undefined,
        42,
    ];
    for (const value of unsupported) {
        assert.equal(getVariants(value), null, `expected null for ${String(value)}`);
        assert.equal(getVariants(value, ['es']), null, `expected null for ${String(value)} with ['es']`);
    }
});

test('variant arrays are frozen and cannot be mutated by callers', () => {
    for (const variants of [getVariants('u'), getVariants('u', ['es'])]) {
        assert.ok(variants !== null);
        assert.equal(Object.isFrozen(variants), true);
        assert.throws(() => {
            variants.push('ũ');
        }, TypeError);
    }
});

test('resolveLanguages falls back to matching system locale when stored list is empty or invalid', () => {
    assert.deepEqual(resolveLanguages([], ['es_ES.UTF-8', 'es', 'C']), ['es']);
    assert.deepEqual(resolveLanguages([], ['es-EC']), ['es']);
    assert.deepEqual(resolveLanguages([], ['fr_CA.UTF-8@euro']), ['fr']);
    assert.deepEqual(resolveLanguages([], ['en_US.UTF-8', 'de_DE.UTF-8']), ['de']);
    assert.deepEqual(resolveLanguages([], ['C']), []);
    assert.deepEqual(resolveLanguages([], ['en_US.UTF-8']), []);
    assert.deepEqual(resolveLanguages([], []), []);

    assert.deepEqual(resolveLanguages(null, ['it_IT.UTF-8']), ['it']);
    assert.deepEqual(resolveLanguages('es', ['fr_FR.UTF-8']), ['fr']);
    assert.deepEqual(resolveLanguages(['xx', 'yy'], ['pt_BR.UTF-8']), ['pt']);
});

test('resolveLanguages normalizes valid stored codes and overrides system locale', () => {
    assert.deepEqual(resolveLanguages(['ca', 'es', 'fr', 'es', 'xx'], ['de_DE.UTF-8']), ['es', 'fr', 'ca']);
    assert.deepEqual(resolveLanguages(['it'], ['es_ES.UTF-8']), ['it']);
});
