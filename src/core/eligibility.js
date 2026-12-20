/**
 * Known non-sensitive Clutter input content purposes (normalized to lowercase names).
 * Sensitive purposes ('password', 'pin') and any unknown values are excluded so they pass through.
 */
export const ALLOWED_CONTENT_PURPOSES = Object.freeze(
    new Set([
        'normal',
        'alpha',
        'digits',
        'number',
        'phone',
        'url',
        'email',
        'name',
        'date',
        'time',
        'datetime',
        'terminal',
    ]),
);

const REQUIRED_INPUT_SOURCE_TYPE = 'xkb';

/**
 * Reports whether the current input context is eligible for accent-key interception.
 * Any missing, sensitive, locked, unfocused, non-xkb, or unknown value returns false.
 *
 * @param {{
 *   hasFocus?: boolean,
 *   sessionLocked?: boolean,
 *   inputSourceType?: string | null,
 *   contentPurpose?: string | null,
 *   contentHints?: { hiddenText?: boolean, sensitiveData?: boolean, unknown?: boolean } | null,
 * } | null | undefined} context
 * @returns {boolean}
 */
export function isEligibleContext(context) {
    if (!context || typeof context !== 'object') return false;
    if (context.hasFocus !== true) return false;
    if (context.sessionLocked !== false) return false;
    if (context.inputSourceType !== REQUIRED_INPUT_SOURCE_TYPE) return false;
    if (typeof context.contentPurpose !== 'string' || !ALLOWED_CONTENT_PURPOSES.has(context.contentPurpose)) {
        return false;
    }
    return hasSafeContentHints(context.contentHints);
}

/**
 * Reports whether normalized content hints are known and non-sensitive.
 *
 * @param {{ hiddenText?: boolean, sensitiveData?: boolean, unknown?: boolean } | null | undefined} hints
 * @returns {boolean}
 */
export function hasSafeContentHints(hints) {
    if (!hints || typeof hints !== 'object') return false;
    if (hints.hiddenText !== false) return false;
    if (hints.sensitiveData !== false) return false;
    if (hints.unknown === true) return false;
    return true;
}

/**
 * Reports whether active keyboard modifiers are eligible for accent-key interception.
 * Shift, Caps Lock, Num Lock, and AltGr are allowed; Ctrl, Alt, Super, Meta, Hyper, and unknown modifiers are not.
 *
 * @param {{
 *   shift?: boolean,
 *   capsLock?: boolean,
 *   numLock?: boolean,
 *   altGr?: boolean,
 *   ctrl?: boolean,
 *   alt?: boolean,
 *   super?: boolean,
 *   meta?: boolean,
 *   hyper?: boolean,
 *   unknown?: boolean,
 * } | null | undefined} modifiers
 * @returns {boolean}
 */
export function isEligibleModifiers(modifiers) {
    if (!modifiers || typeof modifiers !== 'object') return false;
    if (modifiers.ctrl !== false) return false;
    if (modifiers.alt !== false) return false;
    if (modifiers.super !== false) return false;
    if (modifiers.meta !== false) return false;
    if (modifiers.hyper !== false) return false;
    if (modifiers.unknown !== false) return false;
    return true;
}
