import assert from 'node:assert/strict';
import test from 'node:test';
import { isEligibleContext } from '../src/core/eligibility.js';
import {
    buildEligibilityContext,
    createAllowedModifierMask,
    createPurposeMap,
    isEligibleModifierState,
    mapContentHints,
    mapContentPurpose,
    mapPickerDigit,
    normalizeCursorRect,
} from '../src/core/inputContext.js';

const PURPOSE = Object.freeze({
    NORMAL: 0,
    ALPHA: 1,
    EMAIL: 6,
    PASSWORD: 8,
    TERMINAL: 12,
});

const HINTS = Object.freeze({
    NONE: 0,
    SPELLCHECK: 1 << 1,
    AUTO_CAPITALIZATION: 1 << 2,
    HIDDEN_TEXT: 1 << 8,
    SENSITIVE_DATA: 1 << 9,
});

const MOD = Object.freeze({
    SHIFT: 1 << 0,
    LOCK: 1 << 1,
    CONTROL: 1 << 2,
    MOD1: 1 << 3,
    MOD2: 1 << 4,
    MOD3: 1 << 5,
    MOD4: 1 << 6,
    MOD5: 1 << 7,
    BUTTON1: 1 << 8,
    BUTTON2: 1 << 9,
    BUTTON3: 1 << 10,
    BUTTON4: 1 << 11,
    BUTTON5: 1 << 12,
    SUPER: 1 << 26,
    HYPER: 1 << 27,
    META: 1 << 28,
    RELEASE: 1 << 30,
});

const PURPOSE_MAP = createPurposeMap([
    [PURPOSE.NORMAL, 'normal'],
    [PURPOSE.ALPHA, 'alpha'],
    [PURPOSE.EMAIL, 'email'],
    [PURPOSE.PASSWORD, 'password'],
    [PURPOSE.TERMINAL, 'terminal'],
]);

const HINT_FLAGS = Object.freeze({
    hiddenText: HINTS.HIDDEN_TEXT,
    sensitiveData: HINTS.SENSITIVE_DATA,
});

const CONTEXT_MAPPINGS = Object.freeze({
    purposeMap: PURPOSE_MAP,
    hintFlags: HINT_FLAGS,
});

const ALLOWED_MODIFIER_MASK = createAllowedModifierMask(
    [MOD.SHIFT, MOD.LOCK, MOD.MOD2, MOD.MOD5],
    [MOD.BUTTON1, MOD.BUTTON2, MOD.BUTTON3, MOD.BUTTON4, MOD.BUTTON5, MOD.RELEASE],
);

test('createPurposeMap validates numeric entries and throws loudly on missing constants', () => {
    assert.equal(PURPOSE_MAP.get(PURPOSE.NORMAL), 'normal');
    assert.equal(PURPOSE_MAP.get(PURPOSE.PASSWORD), 'password');

    assert.throws(() => createPurposeMap([[undefined, 'normal']]), TypeError);
    assert.throws(() => createPurposeMap([[Number.NaN, 'password']]), TypeError);
    assert.throws(() => createPurposeMap([['0', 'normal']]), TypeError);
});

test('mapContentPurpose maps known raw numbers and returns null for unknown or invalid runtime values', () => {
    assert.equal(mapContentPurpose(PURPOSE.NORMAL, PURPOSE_MAP), 'normal');
    assert.equal(mapContentPurpose(PURPOSE.PASSWORD, PURPOSE_MAP), 'password');
    assert.equal(mapContentPurpose(999, PURPOSE_MAP), null);
    assert.equal(mapContentPurpose(null, PURPOSE_MAP), null);
    assert.equal(mapContentPurpose(undefined, PURPOSE_MAP), null);
    assert.equal(mapContentPurpose(1.5, PURPOSE_MAP), null);
    assert.equal(mapContentPurpose('normal', PURPOSE_MAP), null);
    assert.throws(() => mapContentPurpose(0, null), TypeError);
});

test('mapContentHints detects sensitive flags, fails closed on bad runtime values, and throws on missing masks', () => {
    assert.deepEqual(mapContentHints(HINTS.NONE, HINT_FLAGS), {
        hiddenText: false,
        sensitiveData: false,
        unknown: false,
    });
    assert.deepEqual(mapContentHints(HINTS.SPELLCHECK | HINTS.AUTO_CAPITALIZATION, HINT_FLAGS), {
        hiddenText: false,
        sensitiveData: false,
        unknown: false,
    });
    assert.deepEqual(mapContentHints(HINTS.HIDDEN_TEXT, HINT_FLAGS), {
        hiddenText: true,
        sensitiveData: false,
        unknown: false,
    });
    assert.deepEqual(mapContentHints(HINTS.SENSITIVE_DATA, HINT_FLAGS), {
        hiddenText: false,
        sensitiveData: true,
        unknown: false,
    });
    assert.deepEqual(mapContentHints(HINTS.HIDDEN_TEXT | HINTS.SENSITIVE_DATA, HINT_FLAGS), {
        hiddenText: true,
        sensitiveData: true,
        unknown: false,
    });

    assert.equal(mapContentHints(null, HINT_FLAGS), null);
    assert.equal(mapContentHints(undefined, HINT_FLAGS), null);
    assert.equal(mapContentHints(-1, HINT_FLAGS), null);
    assert.equal(mapContentHints(1.5, HINT_FLAGS), null);
    assert.equal(mapContentHints('0', HINT_FLAGS), null);

    assert.throws(() => mapContentHints(0, { hiddenText: undefined, sensitiveData: 1 }), TypeError);
    assert.throws(() => mapContentHints(0, { hiddenText: 1, sensitiveData: undefined }), TypeError);
});

test('createAllowedModifierMask and isEligibleModifierState allow only configured bits and fail closed on invalid input', () => {
    assert.equal(isEligibleModifierState(0, ALLOWED_MODIFIER_MASK), true);
    for (const bit of [
        MOD.SHIFT,
        MOD.LOCK,
        MOD.MOD2,
        MOD.MOD5,
        MOD.BUTTON1,
        MOD.BUTTON2,
        MOD.BUTTON3,
        MOD.BUTTON4,
        MOD.BUTTON5,
        MOD.RELEASE,
    ]) {
        assert.equal(isEligibleModifierState(bit, ALLOWED_MODIFIER_MASK), true);
    }

    const combinedAllowed = MOD.SHIFT | MOD.LOCK | MOD.MOD2 | MOD.MOD5 | MOD.BUTTON1 | MOD.BUTTON5 | MOD.RELEASE;
    assert.equal(isEligibleModifierState(combinedAllowed, ALLOWED_MODIFIER_MASK), true);

    for (const bit of [
        MOD.CONTROL,
        MOD.MOD1,
        MOD.SUPER,
        MOD.MOD4,
        MOD.META,
        MOD.HYPER,
        MOD.MOD3,
        1 << 20,
        0x80000000,
    ]) {
        assert.equal(isEligibleModifierState(bit, ALLOWED_MODIFIER_MASK), false);
    }
    assert.equal(isEligibleModifierState(MOD.SHIFT | MOD.CONTROL, ALLOWED_MODIFIER_MASK), false);

    assert.equal(isEligibleModifierState(null, ALLOWED_MODIFIER_MASK), false);
    assert.equal(isEligibleModifierState(undefined, ALLOWED_MODIFIER_MASK), false);
    assert.equal(isEligibleModifierState(-1, ALLOWED_MODIFIER_MASK), false);
    assert.equal(isEligibleModifierState(1.5, ALLOWED_MODIFIER_MASK), false);
    assert.equal(isEligibleModifierState(Number.NaN, ALLOWED_MODIFIER_MASK), false);
    assert.equal(isEligibleModifierState(0x100000000, ALLOWED_MODIFIER_MASK), false);
    assert.equal(isEligibleModifierState('0', ALLOWED_MODIFIER_MASK), false);

    assert.throws(() => createAllowedModifierMask(null, []), TypeError);
    assert.throws(() => createAllowedModifierMask([], null), TypeError);
    assert.throws(() => createAllowedModifierMask([MOD.SHIFT, undefined], []), TypeError);
    assert.throws(() => createAllowedModifierMask([MOD.SHIFT], [MOD.BUTTON1, Number.NaN]), TypeError);
    assert.throws(() => createAllowedModifierMask(['1'], []), TypeError);
    assert.throws(() => isEligibleModifierState(0, undefined), TypeError);
    assert.throws(() => isEligibleModifierState(0, Number.NaN), TypeError);
    assert.throws(() => isEligibleModifierState(0, '0'), TypeError);
});

test('buildEligibilityContext builds eligible and fail-closed contexts from raw values', () => {
    const eligible = buildEligibilityContext(
        {
            hasFocus: true,
            sessionLocked: false,
            composing: false,
            inputSourceType: 'xkb',
            rawPurpose: PURPOSE.EMAIL,
            rawHints: HINTS.SPELLCHECK,
        },
        CONTEXT_MAPPINGS,
    );
    assert.equal(isEligibleContext(eligible), true);

    assert.equal(isEligibleContext(buildEligibilityContext(null, CONTEXT_MAPPINGS)), false);
    assert.equal(
        isEligibleContext(
            buildEligibilityContext(
                {
                    hasFocus: true,
                    sessionLocked: 'false',
                    composing: false,
                    inputSourceType: 'xkb',
                    rawPurpose: PURPOSE.NORMAL,
                    rawHints: HINTS.NONE,
                },
                CONTEXT_MAPPINGS,
            ),
        ),
        false,
    );
    assert.equal(
        isEligibleContext(
            buildEligibilityContext(
                {
                    hasFocus: true,
                    sessionLocked: false,
                    composing: true,
                    inputSourceType: 'xkb',
                    rawPurpose: PURPOSE.NORMAL,
                    rawHints: HINTS.NONE,
                },
                CONTEXT_MAPPINGS,
            ),
        ),
        false,
    );
    assert.equal(
        isEligibleContext(
            buildEligibilityContext(
                {
                    hasFocus: true,
                    sessionLocked: false,
                    composing: 'false',
                    inputSourceType: 'xkb',
                    rawPurpose: PURPOSE.NORMAL,
                    rawHints: HINTS.NONE,
                },
                CONTEXT_MAPPINGS,
            ),
        ),
        false,
    );
    assert.equal(
        isEligibleContext(
            buildEligibilityContext(
                {
                    hasFocus: false,
                    sessionLocked: false,
                    composing: false,
                    inputSourceType: 'xkb',
                    rawPurpose: PURPOSE.NORMAL,
                    rawHints: HINTS.NONE,
                },
                CONTEXT_MAPPINGS,
            ),
        ),
        false,
    );
    assert.equal(
        isEligibleContext(
            buildEligibilityContext(
                {
                    hasFocus: true,
                    sessionLocked: false,
                    composing: false,
                    inputSourceType: 'xkb',
                    rawPurpose: PURPOSE.PASSWORD,
                    rawHints: HINTS.NONE,
                },
                CONTEXT_MAPPINGS,
            ),
        ),
        false,
    );
    assert.equal(
        isEligibleContext(
            buildEligibilityContext(
                {
                    hasFocus: true,
                    sessionLocked: false,
                    composing: false,
                    inputSourceType: 'xkb',
                    rawPurpose: PURPOSE.NORMAL,
                    rawHints: HINTS.HIDDEN_TEXT,
                },
                CONTEXT_MAPPINGS,
            ),
        ),
        false,
    );
});

test('normalizeCursorRect supports Graphene.Rect and flat shapes and rejects invalid rects', () => {
    assert.deepEqual(normalizeCursorRect({ origin: { x: 10, y: 20 }, size: { width: 2, height: 16 } }), {
        x: 10,
        y: 20,
        width: 2,
        height: 16,
    });
    assert.deepEqual(normalizeCursorRect({ x: 4, y: 8, width: 1, height: 14 }), {
        x: 4,
        y: 8,
        width: 1,
        height: 14,
    });
    assert.equal(normalizeCursorRect(null), null);
    assert.equal(normalizeCursorRect(undefined), null);
    assert.equal(normalizeCursorRect({ x: Number.NaN, y: 0, width: 1, height: 1 }), null);
    assert.equal(normalizeCursorRect({ x: 0, y: 0, width: Number.POSITIVE_INFINITY, height: 1 }), null);
});

test('mapPickerDigit maps physical XKB number-row keycodes 10-18 regardless of Shift or layout character', () => {
    const usShifted = ['!', '@', '#', '$', '%', '^', '&', '*', '('];
    const azertyUnshifted = ['&', 'é', '"', "'", '(', '-', 'è', '_', 'ç'];

    for (let digit = 1; digit <= 9; digit++) {
        const keyCode = digit + 9;
        assert.equal(mapPickerDigit(keyCode, String(digit)), digit);
        assert.equal(mapPickerDigit(keyCode, usShifted[digit - 1]), digit);
        assert.equal(mapPickerDigit(keyCode, azertyUnshifted[digit - 1]), digit);
        assert.equal(mapPickerDigit(keyCode, null), digit);
    }

    // Physical number-row keycode wins even if character is a different ASCII digit.
    assert.equal(mapPickerDigit(11, '1'), 2);
});

test('mapPickerDigit preserves keypad digits and returns null for non-digit keys', () => {
    const keypadKeyCodes = [87, 88, 89, 83, 84, 85, 79, 80, 81];
    for (let digit = 1; digit <= 9; digit++) {
        assert.equal(mapPickerDigit(keypadKeyCodes[digit - 1], String(digit)), digit);
    }

    assert.equal(mapPickerDigit(9, null), null);
    assert.equal(mapPickerDigit(19, '0'), null);
    assert.equal(mapPickerDigit(19, ')'), null);
    assert.equal(mapPickerDigit(90, '0'), null);
    assert.equal(mapPickerDigit(87, null), null);
    assert.equal(mapPickerDigit(38, 'a'), null);
    assert.equal(mapPickerDigit(null, '3'), 3);
    assert.equal(mapPickerDigit(undefined, '10'), null);
    assert.equal(mapPickerDigit(10.5, '!'), null);
    assert.equal(mapPickerDigit('10', '!'), null);
});
