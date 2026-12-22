const MAX_VARIANTS = 9;

/**
 * Supported preference languages in display and canonical normalization order.
 */
export const SUPPORTED_LANGUAGES = Object.freeze([
    Object.freeze({ code: 'es', label: 'Español' }),
    Object.freeze({ code: 'fr', label: 'Français' }),
    Object.freeze({ code: 'de', label: 'Deutsch' }),
    Object.freeze({ code: 'pt', label: 'Português' }),
    Object.freeze({ code: 'it', label: 'Italiano' }),
    Object.freeze({ code: 'ca', label: 'Català' }),
]);

const SUPPORTED_LANGUAGE_CODES = new Set(SUPPORTED_LANGUAGES.map(({ code }) => code));

function toUpperVariant(char) {
    return char === 'ß' ? 'ẞ' : char.toUpperCase();
}

function buildVariantMap(entries) {
    const result = new Map();
    for (const [base, variants] of entries) {
        result.set(base, Object.freeze(variants));
        const upperBase = toUpperVariant(base);
        if (upperBase !== base) {
            result.set(upperBase, Object.freeze(variants.map(toUpperVariant)));
        }
    }
    return result;
}

/**
 * macOS press-and-hold character variant entries (US layout base keys).
 *
 * Each list is ordered most-common first following macOS PressAndHold conventions
 * and capped at 9 entries because picker selection digits support 1-9 only.
 * Digits 1-9, space, Enter, and arrow keys are intentionally excluded as base keys.
 * Uppercase rows are derived programmatically from lowercase rows (mapping ß -> ẞ).
 */
const BASE_VARIANTS = buildVariantMap([
    // Vowels
    ['a', ['à', 'á', 'â', 'ä', 'æ', 'ã', 'å', 'ā']],
    ['e', ['è', 'é', 'ê', 'ë', 'ē', 'ė', 'ę']],
    ['i', ['î', 'ï', 'í', 'ī', 'į', 'ì']],
    ['o', ['ô', 'ö', 'ò', 'ó', 'œ', 'ø', 'ō', 'õ']],
    ['u', ['û', 'ü', 'ù', 'ú', 'ū']],
    ['y', ['ÿ', 'ý']],

    // Consonants
    ['c', ['ç', 'ć', 'č']],
    ['d', ['ď', 'đ', 'ð']],
    ['g', ['ğ', 'ġ', 'ģ']],
    ['k', ['ķ']],
    ['l', ['ł', 'ľ', 'ĺ']],
    ['n', ['ñ', 'ń']],
    ['r', ['ř', 'ŕ']],
    ['s', ['ß', 'ś', 'š']],
    ['t', ['ť', 'ț', 'þ']],
    ['w', ['ŵ', 'ẃ', 'ẁ', 'ẅ']],
    ['z', ['ž', 'ź', 'ż']],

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
]);

/**
 * Per-language priority variants, containing only characters used by each language.
 * Uppercase rows are derived programmatically from lowercase rows (mapping ß -> ẞ).
 */
const LANGUAGE_VARIANTS = new Map([
    // Spanish: acute accents, diaeresis on u, ñ, and inverted punctuation
    [
        'es',
        buildVariantMap([
            ['a', ['á']],
            ['e', ['é']],
            ['i', ['í']],
            ['o', ['ó']],
            ['u', ['ú', 'ü']],
            ['n', ['ñ']],
            ['?', ['¿']],
            ['!', ['¡']],
        ]),
    ],
    // French: acute/grave/circumflex/diaeresis vowels, ligatures æ/œ, and ç
    [
        'fr',
        buildVariantMap([
            ['a', ['à', 'â', 'æ']],
            ['e', ['é', 'è', 'ê', 'ë']],
            ['i', ['î', 'ï']],
            ['o', ['ô', 'œ']],
            ['u', ['ù', 'û', 'ü']],
            ['c', ['ç']],
            ['y', ['ÿ']],
        ]),
    ],
    // German: umlauts and eszett (lowercase and capital)
    [
        'de',
        buildVariantMap([
            ['a', ['ä']],
            ['o', ['ö']],
            ['u', ['ü']],
            ['s', ['ß']],
        ]),
    ],
    // Portuguese: acute, tilde, grave, circumflex, diaeresis on u, and ç
    [
        'pt',
        buildVariantMap([
            ['a', ['á', 'ã', 'à', 'â']],
            ['e', ['é', 'ê']],
            ['i', ['í']],
            ['o', ['ó', 'õ', 'ô']],
            ['u', ['ú', 'ü']],
            ['c', ['ç']],
        ]),
    ],
    // Italian: grave and acute vowel accents
    [
        'it',
        buildVariantMap([
            ['a', ['à']],
            ['e', ['è', 'é']],
            ['i', ['ì', 'í']],
            ['o', ['ò', 'ó']],
            ['u', ['ù', 'ú']],
        ]),
    ],
    // Catalan: acute/grave/diaeresis vowels and ç (omits punt volat digraph l·l)
    [
        'ca',
        buildVariantMap([
            ['a', ['à']],
            ['e', ['é', 'è']],
            ['i', ['í', 'ï']],
            ['o', ['ó', 'ò']],
            ['u', ['ú', 'ü']],
            ['c', ['ç']],
        ]),
    ],
]);

/**
 * Extracts valid supported language codes from an arbitrary iterable, preserving order.
 *
 * @param {unknown} languages
 * @returns {string[]}
 */
function extractValidLanguages(languages) {
    if (!languages || typeof languages[Symbol.iterator] !== 'function' || typeof languages === 'string') {
        return [];
    }
    const valid = [];
    for (const code of languages) {
        if (typeof code === 'string' && SUPPORTED_LANGUAGE_CODES.has(code)) {
            valid.push(code);
        }
    }
    return valid;
}

/**
 * Appends unique entries from source into target up to MAX_VARIANTS.
 *
 * @param {string[]} target
 * @param {Set<string>} seen
 * @param {readonly string[] | undefined} source
 */
function appendUniqueVariants(target, seen, source) {
    if (!source) return;
    for (const variant of source) {
        if (target.length >= MAX_VARIANTS) return;
        if (seen.has(variant)) continue;
        seen.add(variant);
        target.push(variant);
    }
}

/**
 * Extracts the lowercase primary language tag from a POSIX/BCP-47 locale string.
 *
 * @param {unknown} locale
 * @returns {string | null}
 */
function extractPrimaryTag(locale) {
    if (typeof locale !== 'string' || locale.length === 0) return null;
    const match = /^([^_\-.@]+)/.exec(locale);
    return match ? match[1].toLowerCase() : null;
}

/**
 * Returns the press-and-hold accent/special variants for a base character, or null if unsupported.
 * When `languages` contains supported codes, variants from those languages are prioritized in the
 * given order before the remaining macOS base variants, de-duplicated and capped at 9.
 *
 * @param {string | null | undefined} character
 * @param {Iterable<string>} [languages]
 * @returns {readonly string[] | null}
 */
export function getVariants(character, languages = []) {
    if (typeof character !== 'string') return null;

    const base = BASE_VARIANTS.get(character);
    const validLanguages = extractValidLanguages(languages);
    if (validLanguages.length === 0) {
        return base ?? null;
    }

    const merged = [];
    const seen = new Set();
    for (const code of validLanguages) {
        appendUniqueVariants(merged, seen, LANGUAGE_VARIANTS.get(code)?.get(character));
    }
    appendUniqueVariants(merged, seen, base);

    return merged.length > 0 ? Object.freeze(merged) : null;
}

/**
 * Resolves the active language list from the stored preference value and system locale names.
 * Valid stored codes are de-duplicated and normalized to SUPPORTED_LANGUAGES order. When the
 * stored list resolves to empty, falls back to the first matching system locale primary tag.
 *
 * @param {unknown} value
 * @param {unknown} systemLanguageNames
 * @returns {string[]}
 */
export function resolveLanguages(value, systemLanguageNames) {
    if (Array.isArray(value)) {
        const selected = new Set(
            value.filter((code) => typeof code === 'string' && SUPPORTED_LANGUAGE_CODES.has(code)),
        );
        if (selected.size > 0) {
            return SUPPORTED_LANGUAGES.map(({ code }) => code).filter((code) => selected.has(code));
        }
    }

    if (Array.isArray(systemLanguageNames)) {
        for (const locale of systemLanguageNames) {
            const tag = extractPrimaryTag(locale);
            if (tag && SUPPORTED_LANGUAGE_CODES.has(tag)) {
                return [tag];
            }
        }
    }

    return [];
}
