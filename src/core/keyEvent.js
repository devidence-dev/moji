import { isEligibleModifierState, mapPickerDigit } from './inputContext.js';

/**
 * Builds a plain key-event record from already-extracted runtime values (no GNOME/Clutter imports).
 *
 * @param {{
 *   type: string,
 *   keyId: number,
 *   unicode: number,
 *   keySymbol: number,
 *   flagsRepeated: boolean,
 *   state: number,
 *   specialKeys: Map<number, string>,
 *   modifierKeySymbols: Set<number>,
 *   allowedModifierMask: number,
 * }} input
 * @returns {{
 *   type: string,
 *   keyId: number,
 *   character: string | null,
 *   pickerDigit: number | null,
 *   specialKey: string | null,
 *   isModifier: boolean,
 *   isRepeat: boolean,
 *   modifiersEligible: boolean,
 * }}
 */
export function buildKeyEvent({
    type,
    keyId,
    unicode,
    keySymbol,
    flagsRepeated,
    state,
    specialKeys,
    modifierKeySymbols,
    allowedModifierMask,
}) {
    const character = unicode > 0 ? String.fromCodePoint(unicode) : null;

    return {
        type,
        keyId,
        character,
        pickerDigit: mapPickerDigit(keyId, character),
        specialKey: specialKeys.get(keySymbol) ?? null,
        isModifier: modifierKeySymbols.has(keySymbol),
        isRepeat: Boolean(flagsRepeated),
        modifiersEligible: isEligibleModifierState(state, allowedModifierMask),
    };
}
