/**
 * macOS press-and-hold character variant entries (US layout base keys).
 *
 * Each list is ordered most-common first following macOS PressAndHold conventions
 * and capped at 9 entries because picker selection digits support 1-9 only.
 * Digits 1-9, space, Enter, and arrow keys are intentionally excluded as base keys.
 */
const VARIANT_ENTRIES = [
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
];

const CHAR_VARIANTS = new Map(VARIANT_ENTRIES);

/**
 * Returns the press-and-hold accent/special variants for a base character, or null if unsupported.
 *
 * @param {string | null | undefined} character
 * @returns {readonly string[] | null}
 */
export function getVariants(character) {
    if (typeof character !== 'string') return null;
    return CHAR_VARIANTS.get(character) ?? null;
}
