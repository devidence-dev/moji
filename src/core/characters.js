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

/**
 * macOS press-and-hold character variant entries (US layout base keys).
 *
 * Each list is ordered most-common first following macOS PressAndHold conventions
 * and capped at 9 entries because picker selection digits support 1-9 only.
 * Digits 1-9, space, Enter, and arrow keys are intentionally excluded as base keys.
 */
const BASE_VARIANTS = new Map([
    // Vowels
    ['a', Object.freeze(['à', 'á', 'â', 'ä', 'æ', 'ã', 'å', 'ā'])],
    ['A', Object.freeze(['À', 'Á', 'Â', 'Ä', 'Æ', 'Ã', 'Å', 'Ā'])],
    ['e', Object.freeze(['è', 'é', 'ê', 'ë', 'ē', 'ė', 'ę'])],
    ['E', Object.freeze(['È', 'É', 'Ê', 'Ë', 'Ē', 'Ė', 'Ę'])],
    ['i', Object.freeze(['î', 'ï', 'í', 'ī', 'į', 'ì'])],
    ['I', Object.freeze(['Î', 'Ï', 'Í', 'Ī', 'Į', 'Ì'])],
    ['o', Object.freeze(['ô', 'ö', 'ò', 'ó', 'œ', 'ø', 'ō', 'õ'])],
    ['O', Object.freeze(['Ô', 'Ö', 'Ò', 'Ó', 'Œ', 'Ø', 'Ō', 'Õ'])],
    ['u', Object.freeze(['û', 'ü', 'ù', 'ú', 'ū'])],
    ['U', Object.freeze(['Û', 'Ü', 'Ù', 'Ú', 'Ū'])],
    ['y', Object.freeze(['ÿ', 'ý'])],
    ['Y', Object.freeze(['Ÿ', 'Ý'])],

    // Consonants
    ['c', Object.freeze(['ç', 'ć', 'č'])],
    ['C', Object.freeze(['Ç', 'Ć', 'Č'])],
    ['d', Object.freeze(['ď', 'đ', 'ð'])],
    ['D', Object.freeze(['Ď', 'Đ', 'Ð'])],
    ['g', Object.freeze(['ğ', 'ġ', 'ģ'])],
    ['G', Object.freeze(['Ğ', 'Ġ', 'Ģ'])],
    ['k', Object.freeze(['ķ'])],
    ['K', Object.freeze(['Ķ'])],
    ['l', Object.freeze(['ł', 'ľ', 'ĺ'])],
    ['L', Object.freeze(['Ł', 'Ľ', 'Ĺ'])],
    ['n', Object.freeze(['ñ', 'ń'])],
    ['N', Object.freeze(['Ñ', 'Ń'])],
    ['r', Object.freeze(['ř', 'ŕ'])],
    ['R', Object.freeze(['Ř', 'Ŕ'])],
    ['s', Object.freeze(['ß', 'ś', 'š'])],
    ['S', Object.freeze(['ẞ', 'Ś', 'Š'])],
    ['t', Object.freeze(['ť', 'ț', 'þ'])],
    ['T', Object.freeze(['Ť', 'Ț', 'Þ'])],
    ['w', Object.freeze(['ŵ', 'ẃ', 'ẁ', 'ẅ'])],
    ['W', Object.freeze(['Ŵ', 'Ẃ', 'Ẁ', 'Ẅ'])],
    ['z', Object.freeze(['ž', 'ź', 'ż'])],
    ['Z', Object.freeze(['Ž', 'Ź', 'Ż'])],

    // Symbols and punctuation
    ['-', Object.freeze(['–', '—', '•', '·'])],
    ["'", Object.freeze(['’', '‘', '‚', '′'])],
    ['"', Object.freeze(['”', '“', '„', '«', '»', '″'])],
    ['.', Object.freeze(['…'])],
    ['?', Object.freeze(['¿'])],
    ['!', Object.freeze(['¡'])],
    ['$', Object.freeze(['€', '£', '¥', '¢', '₹', '₩', '₽', '₺'])],
    ['%', Object.freeze(['‰', '‱'])],
    ['0', Object.freeze(['°', '⁰', '₀', '∅'])],
]);

/**
 * Per-language priority variants, containing only characters used by each language.
 */
const LANGUAGE_VARIANTS = new Map([
    // Spanish: acute accents, diaeresis on u, ñ, and inverted punctuation
    [
        'es',
        new Map([
            ['a', Object.freeze(['á'])],
            ['A', Object.freeze(['Á'])],
            ['e', Object.freeze(['é'])],
            ['E', Object.freeze(['É'])],
            ['i', Object.freeze(['í'])],
            ['I', Object.freeze(['Í'])],
            ['o', Object.freeze(['ó'])],
            ['O', Object.freeze(['Ó'])],
            ['u', Object.freeze(['ú', 'ü'])],
            ['U', Object.freeze(['Ú', 'Ü'])],
            ['n', Object.freeze(['ñ'])],
            ['N', Object.freeze(['Ñ'])],
            ['?', Object.freeze(['¿'])],
            ['!', Object.freeze(['¡'])],
        ]),
    ],
    // French: acute/grave/circumflex/diaeresis vowels, ligatures æ/œ, and ç
    [
        'fr',
        new Map([
            ['a', Object.freeze(['à', 'â', 'æ'])],
            ['A', Object.freeze(['À', 'Â', 'Æ'])],
            ['e', Object.freeze(['é', 'è', 'ê', 'ë'])],
            ['E', Object.freeze(['É', 'È', 'Ê', 'Ë'])],
            ['i', Object.freeze(['î', 'ï'])],
            ['I', Object.freeze(['Î', 'Ï'])],
            ['o', Object.freeze(['ô', 'œ'])],
            ['O', Object.freeze(['Ô', 'Œ'])],
            ['u', Object.freeze(['ù', 'û', 'ü'])],
            ['U', Object.freeze(['Ù', 'Û', 'Ü'])],
            ['c', Object.freeze(['ç'])],
            ['C', Object.freeze(['Ç'])],
            ['y', Object.freeze(['ÿ'])],
            ['Y', Object.freeze(['Ÿ'])],
        ]),
    ],
    // German: umlauts and eszett (lowercase and capital)
    [
        'de',
        new Map([
            ['a', Object.freeze(['ä'])],
            ['A', Object.freeze(['Ä'])],
            ['o', Object.freeze(['ö'])],
            ['O', Object.freeze(['Ö'])],
            ['u', Object.freeze(['ü'])],
            ['U', Object.freeze(['Ü'])],
            ['s', Object.freeze(['ß'])],
            ['S', Object.freeze(['ẞ'])],
        ]),
    ],
    // Portuguese: acute, tilde, grave, circumflex, diaeresis on u, and ç
    [
        'pt',
        new Map([
            ['a', Object.freeze(['á', 'ã', 'à', 'â'])],
            ['A', Object.freeze(['Á', 'Ã', 'À', 'Â'])],
            ['e', Object.freeze(['é', 'ê'])],
            ['E', Object.freeze(['É', 'Ê'])],
            ['i', Object.freeze(['í'])],
            ['I', Object.freeze(['Í'])],
            ['o', Object.freeze(['ó', 'õ', 'ô'])],
            ['O', Object.freeze(['Ó', 'Õ', 'Ô'])],
            ['u', Object.freeze(['ú', 'ü'])],
            ['U', Object.freeze(['Ú', 'Ü'])],
            ['c', Object.freeze(['ç'])],
            ['C', Object.freeze(['Ç'])],
        ]),
    ],
    // Italian: grave and acute vowel accents
    [
        'it',
        new Map([
            ['a', Object.freeze(['à'])],
            ['A', Object.freeze(['À'])],
            ['e', Object.freeze(['è', 'é'])],
            ['E', Object.freeze(['È', 'É'])],
            ['i', Object.freeze(['ì', 'í'])],
            ['I', Object.freeze(['Ì', 'Í'])],
            ['o', Object.freeze(['ò', 'ó'])],
            ['O', Object.freeze(['Ò', 'Ó'])],
            ['u', Object.freeze(['ù', 'ú'])],
            ['U', Object.freeze(['Ù', 'Ú'])],
        ]),
    ],
    // Catalan: acute/grave/diaeresis vowels and ç (omits punt volat digraph l·l)
    [
        'ca',
        new Map([
            ['a', Object.freeze(['à'])],
            ['A', Object.freeze(['À'])],
            ['e', Object.freeze(['é', 'è'])],
            ['E', Object.freeze(['É', 'È'])],
            ['i', Object.freeze(['í', 'ï'])],
            ['I', Object.freeze(['Í', 'Ï'])],
            ['o', Object.freeze(['ó', 'ò'])],
            ['O', Object.freeze(['Ó', 'Ò'])],
            ['u', Object.freeze(['ú', 'ü'])],
            ['U', Object.freeze(['Ú', 'Ü'])],
            ['c', Object.freeze(['ç'])],
            ['C', Object.freeze(['Ç'])],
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
