import assert from 'node:assert/strict';
import test from 'node:test';
import { getVariants } from '../src/core/characters.js';

const EXPECTED_TABLE = [
    // Vowels
    ['a', ['à', 'á', 'â', 'ä', 'æ', 'ã', 'å', 'ā']],
    ['A', ['À', 'Á', 'Â', 'Ä', 'Æ', 'Ã', 'Å', 'Ā']],
    ['e', ['è', 'é', 'ê', 'ë', 'ē', 'ė', 'ę']],
    ['E', ['È', 'É', 'Ê', 'Ë', 'Ē', 'Ė', 'Ę']],
    ['i', ['î', 'ï', 'í', 'ī', 'į', 'ì']],
    ['I', ['Î', 'Ï', 'Í', 'Ī', 'Į', 'Ì']],
    ['o', ['ô', 'ö', 'ò', 'ó', 'œ', 'ø', 'ō', 'õ']],
    ['O', ['Ô', 'Ö', 'Ò', 'Ó', 'Œ', 'Ø', 'Ō', 'Õ']],
    ['u', ['û', 'ü', 'ù', 'ú', 'ū']],
    ['U', ['Û', 'Ü', 'Ù', 'Ú', 'Ū']],
    ['y', ['ÿ', 'ý']],
    ['Y', ['Ÿ', 'Ý']],

    // Consonants
    ['c', ['ç', 'ć', 'č']],
    ['C', ['Ç', 'Ć', 'Č']],
    ['d', ['ď', 'đ', 'ð']],
    ['D', ['Ď', 'Đ', 'Ð']],
    ['g', ['ğ', 'ġ', 'ģ']],
    ['G', ['Ğ', 'Ġ', 'Ģ']],
    ['k', ['ķ']],
    ['K', ['Ķ']],
    ['l', ['ł', 'ľ', 'ĺ']],
    ['L', ['Ł', 'Ľ', 'Ĺ']],
    ['n', ['ñ', 'ń']],
    ['N', ['Ñ', 'Ń']],
    ['r', ['ř', 'ŕ']],
    ['R', ['Ř', 'Ŕ']],
    ['s', ['ß', 'ś', 'š']],
    ['S', ['ẞ', 'Ś', 'Š']],
    ['t', ['ť', 'ț', 'þ']],
    ['T', ['Ť', 'Ț', 'Þ']],
    ['w', ['ŵ', 'ẃ', 'ẁ', 'ẅ']],
    ['W', ['Ŵ', 'Ẃ', 'Ẁ', 'Ẅ']],
    ['z', ['ž', 'ź', 'ż']],
    ['Z', ['Ž', 'Ź', 'Ż']],

    // Symbols and punctuation
    ['-', ['–', '—', '•', '·']],
    ["'", ['’', '‘', '‚', '′']],
    ['"', ['”', '“', '„', '«', '»', '″']],
    ['.', ['…']],
    ['?', ['¿']],
    ['!', ['¡']],
    ['$', ['€', '£', '¥', '¢', '₹', '₩', '₽', '₺']],
    ['%', ['‰', '‱']],
    ['0', ['°', '⁰', '₀', '∅']],
];

test('every supported base character returns its expected macOS-ordered variants', () => {
    for (const [base, expected] of EXPECTED_TABLE) {
        assert.deepEqual(getVariants(base), expected, `variants for ${base}`);
    }
});

test('no variant list exceeds 9 entries and no list contains duplicates', () => {
    for (const [base] of EXPECTED_TABLE) {
        const variants = getVariants(base);
        assert.ok(Array.isArray(variants) && variants.length >= 1, `non-empty variants for ${base}`);
        assert.ok(variants.length <= 9, `at most 9 variants for ${base}, got ${variants.length}`);
        assert.equal(new Set(variants).size, variants.length, `no duplicates for ${base}`);
    }
});

test('uppercase and lowercase letter pairs have consistent lengths and order', () => {
    const letterBases = ['a', 'e', 'i', 'o', 'u', 'y', 'c', 'd', 'g', 'k', 'l', 'n', 'r', 's', 't', 'w', 'z'];
    for (const lower of letterBases) {
        const upper = lower.toUpperCase();
        const lowerVariants = getVariants(lower);
        const upperVariants = getVariants(upper);
        assert.ok(lowerVariants && upperVariants, `pair exists for ${lower}/${upper}`);
        assert.equal(lowerVariants.length, upperVariants.length, `length mismatch for ${lower}/${upper}`);
        for (let i = 0; i < lowerVariants.length; i++) {
            assert.equal(
                lowerVariants[i].toUpperCase(),
                upperVariants[i] === 'ẞ' ? 'SS' : upperVariants[i],
                `case pair mismatch at ${lower}[${i}] (${lowerVariants[i]} vs ${upperVariants[i]})`,
            );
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
    }
});

test('variant arrays are frozen and cannot be mutated by callers', () => {
    const variants = getVariants('u');
    assert.ok(variants !== null);
    assert.equal(Object.isFrozen(variants), true);
    assert.throws(() => {
        variants.push('ũ');
    }, TypeError);
});
