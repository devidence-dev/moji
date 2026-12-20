const SPANISH_VARIANT_ENTRIES = [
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
];

const SPANISH_VARIANTS = new Map(SPANISH_VARIANT_ENTRIES);

/**
 * Returns the Spanish accent/special variants for a base character, or null if unsupported.
 *
 * @param {string | null | undefined} character
 * @returns {readonly string[] | null}
 */
export function getVariants(character) {
    if (typeof character !== 'string') return null;
    return SPANISH_VARIANTS.get(character) ?? null;
}

/**
 * Reports whether the given base character has Spanish variants.
 *
 * @param {string | null | undefined} character
 * @returns {boolean}
 */
export function hasVariants(character) {
    return getVariants(character) !== null;
}

/**
 * Returns all supported base characters.
 *
 * @returns {readonly string[]}
 */
export function getSupportedCharacters() {
    return Object.freeze([...SPANISH_VARIANTS.keys()]);
}
