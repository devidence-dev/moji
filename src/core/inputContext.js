function assertNumber(value, label) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
        throw new TypeError(`Missing or invalid numeric constant for ${label}`);
    }
}

function isNonNegativeInteger(value) {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/**
 * Builds a validated lookup map from raw numeric Clutter content-purpose values to names.
 * Throws if any configured enum value is missing so broken platform constants fail loudly.
 *
 * @param {Array<[number, string]>} entries
 * @returns {Map<number, string>}
 */
export function createPurposeMap(entries) {
    const map = new Map();
    for (const [value, name] of entries) {
        assertNumber(value, `content purpose ${name}`);
        map.set(value, name);
    }
    return map;
}

/**
 * Maps a raw runtime Clutter content-purpose value to a normalized name, or null when unknown.
 *
 * @param {unknown} rawPurpose
 * @param {Map<number, string>} purposeMap
 * @returns {string | null}
 */
export function mapContentPurpose(rawPurpose, purposeMap) {
    if (!(purposeMap instanceof Map)) {
        throw new TypeError('purposeMap must be a Map');
    }
    if (typeof rawPurpose !== 'number' || !Number.isInteger(rawPurpose)) {
        return null;
    }
    return purposeMap.get(rawPurpose) ?? null;
}

/**
 * Maps a raw runtime Clutter content-hints bitmask to normalized flags, or null when invalid.
 * Throws if the configured flag bitmasks are missing.
 *
 * @param {unknown} rawHints
 * @param {{ hiddenText: number, sensitiveData: number }} hintFlags
 * @returns {{ hiddenText: boolean, sensitiveData: boolean, unknown: boolean } | null}
 */
export function mapContentHints(rawHints, hintFlags) {
    assertNumber(hintFlags?.hiddenText, 'content hint HIDDEN_TEXT');
    assertNumber(hintFlags?.sensitiveData, 'content hint SENSITIVE_DATA');

    if (!isNonNegativeInteger(rawHints)) {
        return null;
    }

    return {
        hiddenText: (rawHints & hintFlags.hiddenText) !== 0,
        sensitiveData: (rawHints & hintFlags.sensitiveData) !== 0,
        unknown: false,
    };
}

const REQUIRED_MODIFIER_KEYS = Object.freeze([
    'shift',
    'capsLock',
    'numLock',
    'altGr',
    'ctrl',
    'alt',
    'super',
    'mod4',
    'meta',
    'hyper',
    'mod3',
]);

function combineRequiredMasks(masks, label) {
    if (!Array.isArray(masks)) {
        throw new TypeError(`Missing or invalid mask list for ${label}`);
    }
    let combined = 0;
    for (const mask of masks) {
        assertNumber(mask, label);
        combined |= mask;
    }
    return combined;
}

function validateModifierMasks(modifierMasks) {
    if (!modifierMasks || typeof modifierMasks !== 'object') {
        throw new TypeError('modifierMasks must be an object');
    }
    for (const key of REQUIRED_MODIFIER_KEYS) {
        assertNumber(modifierMasks[key], `modifier ${key}`);
    }
}

/**
 * Maps a raw runtime Clutter modifier bitmask to normalized modifier booleans, or null when invalid.
 * Throws if any configured modifier mask constant is missing.
 *
 * @param {unknown} rawState
 * @param {{
 *   shift: number,
 *   capsLock: number,
 *   numLock: number,
 *   altGr: number,
 *   ctrl: number,
 *   alt: number,
 *   super: number,
 *   mod4: number,
 *   meta: number,
 *   hyper: number,
 *   mod3: number,
 *   ignored: number[],
 * }} modifierMasks
 * @returns {{
 *   shift: boolean,
 *   capsLock: boolean,
 *   numLock: boolean,
 *   altGr: boolean,
 *   ctrl: boolean,
 *   alt: boolean,
 *   super: boolean,
 *   meta: boolean,
 *   hyper: boolean,
 *   unknown: boolean,
 * } | null}
 */
export function mapModifiers(rawState, modifierMasks) {
    validateModifierMasks(modifierMasks);
    const ignoredMask = combineRequiredMasks(modifierMasks.ignored, 'ignored modifiers');

    if (!isNonNegativeInteger(rawState)) {
        return null;
    }

    const allowedMask = modifierMasks.shift | modifierMasks.capsLock | modifierMasks.numLock | modifierMasks.altGr;
    const superMask = modifierMasks.super | modifierMasks.mod4;
    const disallowedMask =
        modifierMasks.ctrl |
        modifierMasks.alt |
        superMask |
        modifierMasks.meta |
        modifierMasks.hyper |
        modifierMasks.mod3;

    const unknownBits = rawState & ~(allowedMask | disallowedMask | ignoredMask);
    return {
        shift: (rawState & modifierMasks.shift) !== 0,
        capsLock: (rawState & modifierMasks.capsLock) !== 0,
        numLock: (rawState & modifierMasks.numLock) !== 0,
        altGr: (rawState & modifierMasks.altGr) !== 0,
        ctrl: (rawState & modifierMasks.ctrl) !== 0,
        alt: (rawState & modifierMasks.alt) !== 0,
        super: (rawState & superMask) !== 0,
        meta: (rawState & modifierMasks.meta) !== 0,
        hyper: (rawState & modifierMasks.hyper) !== 0,
        unknown: unknownBits !== 0 || (rawState & modifierMasks.mod3) !== 0,
    };
}

/**
 * Builds a normalized eligibility context from raw tracked and runtime values.
 *
 * @param {{
 *   hasFocus?: unknown,
 *   sessionLocked?: unknown,
 *   inputSourceType?: unknown,
 *   rawPurpose?: unknown,
 *   rawHints?: unknown,
 * } | null | undefined} snapshot
 * @param {{
 *   purposeMap: Map<number, string>,
 *   hintFlags: { hiddenText: number, sensitiveData: number },
 * }} mappings
 * @returns {{
 *   hasFocus: boolean,
 *   sessionLocked: boolean | undefined,
 *   inputSourceType: string | null,
 *   contentPurpose: string | null,
 *   contentHints: { hiddenText: boolean, sensitiveData: boolean, unknown: boolean } | null,
 * }}
 */
export function buildEligibilityContext(snapshot, mappings) {
    if (!snapshot || typeof snapshot !== 'object') {
        return {
            hasFocus: false,
            sessionLocked: undefined,
            inputSourceType: null,
            contentPurpose: null,
            contentHints: null,
        };
    }

    return {
        hasFocus: snapshot.hasFocus === true,
        sessionLocked: typeof snapshot.sessionLocked === 'boolean' ? snapshot.sessionLocked : undefined,
        inputSourceType: typeof snapshot.inputSourceType === 'string' ? snapshot.inputSourceType : null,
        contentPurpose: mapContentPurpose(snapshot.rawPurpose, mappings.purposeMap),
        contentHints: mapContentHints(snapshot.rawHints, mappings.hintFlags),
    };
}

/**
 * Normalizes a cursor rectangle (either Graphene.Rect with origin/size or flat x/y/width/height).
 *
 * @param {unknown} rect
 * @returns {{ x: number, y: number, width: number, height: number } | null}
 */
export function normalizeCursorRect(rect) {
    if (!rect || typeof rect !== 'object') return null;

    const x = rect.origin ? rect.origin.x : rect.x;
    const y = rect.origin ? rect.origin.y : rect.y;
    const width = rect.size ? rect.size.width : rect.width;
    const height = rect.size ? rect.size.height : rect.height;

    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
        return null;
    }
    return { x, y, width, height };
}

// Clutter.Event.get_key_code() returns XKB keycodes (evdev + 8), where physical
// number-row keys 1-9 are 10-18 (evdev KEY_1=2 .. KEY_9=10).
const NUMBER_ROW_FIRST_KEYCODE = 10;
const NUMBER_ROW_LAST_KEYCODE = 18;

/**
 * Maps a physical XKB number-row keycode (10-18) or a fallback ASCII digit character ('1'-'9',
 * such as keypad KP_1-KP_9) to a 1-based picker digit (1-9), or null when not a picker digit.
 *
 * Physical number-row keycodes take precedence over the keysym character so holding Shift
 * (e.g. US Shift+1 -> '!') or typing unshifted on layouts like AZERTY (1 -> '&') still selects
 * the corresponding variant position.
 *
 * @param {unknown} keyCode
 * @param {unknown} [character]
 * @returns {number | null}
 */
export function mapPickerDigit(keyCode, character = null) {
    if (
        typeof keyCode === 'number' &&
        Number.isInteger(keyCode) &&
        keyCode >= NUMBER_ROW_FIRST_KEYCODE &&
        keyCode <= NUMBER_ROW_LAST_KEYCODE
    ) {
        return keyCode - NUMBER_ROW_FIRST_KEYCODE + 1;
    }

    if (typeof character === 'string' && character.length === 1) {
        const code = character.codePointAt(0);
        if (code >= 49 && code <= 57) {
            return code - 48;
        }
    }

    return null;
}
