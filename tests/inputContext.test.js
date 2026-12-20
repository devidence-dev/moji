import assert from 'node:assert/strict';
import test from 'node:test';
import { isEligibleContext, isEligibleModifiers } from '../src/core/eligibility.js';
import {
    buildEligibilityContext,
    createPurposeMap,
    InputContextTracker,
    mapContentHints,
    mapContentPurpose,
    mapModifiers,
    mapPickerDigit,
    normalizeCursorRect,
} from '../src/core/inputContext.js';

const PURPOSE = Object.freeze({
    NORMAL: 0,
    ALPHA: 1,
    EMAIL: 6,
    PASSWORD: 8,
    PIN: 9,
    TERMINAL: 13,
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
    [PURPOSE.PIN, 'pin'],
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

const MODIFIER_MASKS = Object.freeze({
    shift: MOD.SHIFT,
    capsLock: MOD.LOCK,
    numLock: MOD.MOD2,
    altGr: MOD.MOD5,
    ctrl: MOD.CONTROL,
    alt: MOD.MOD1,
    super: MOD.SUPER,
    mod4: MOD.MOD4,
    meta: MOD.META,
    hyper: MOD.HYPER,
    mod3: MOD.MOD3,
    ignored: Object.freeze([MOD.BUTTON1, MOD.BUTTON2, MOD.BUTTON3, MOD.BUTTON4, MOD.BUTTON5, MOD.RELEASE]),
});

const UNLOCKED_XKB = Object.freeze({
    sessionLocked: false,
    inputSourceType: 'xkb',
});

function isTrackerEligible(tracker, runtime = UNLOCKED_XKB) {
    return isEligibleContext(tracker.toEligibilityContext(runtime, CONTEXT_MAPPINGS));
}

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

test('mapModifiers maps allowed, disallowed, ignored, and unknown bits and throws on missing masks', () => {
    const allowedState = MOD.SHIFT | MOD.LOCK | MOD.MOD2 | MOD.MOD5 | MOD.BUTTON1 | MOD.RELEASE;
    const allowed = mapModifiers(allowedState, MODIFIER_MASKS);
    assert.equal(isEligibleModifiers(allowed), true);
    assert.equal(allowed.shift, true);
    assert.equal(allowed.capsLock, true);
    assert.equal(allowed.numLock, true);
    assert.equal(allowed.altGr, true);
    assert.equal(allowed.unknown, false);

    for (const bit of [MOD.CONTROL, MOD.MOD1, MOD.SUPER, MOD.MOD4, MOD.META, MOD.HYPER, MOD.MOD3, 1 << 20]) {
        assert.equal(isEligibleModifiers(mapModifiers(bit, MODIFIER_MASKS)), false);
    }

    assert.equal(mapModifiers(null, MODIFIER_MASKS), null);
    assert.equal(mapModifiers(undefined, MODIFIER_MASKS), null);
    assert.equal(mapModifiers(-1, MODIFIER_MASKS), null);
    assert.equal(mapModifiers(Number.NaN, MODIFIER_MASKS), null);

    assert.throws(() => mapModifiers(0, { ...MODIFIER_MASKS, ctrl: undefined }), TypeError);
    assert.throws(() => mapModifiers(0, { ...MODIFIER_MASKS, ignored: [MOD.BUTTON1, undefined] }), TypeError);
});

test('buildEligibilityContext builds eligible and fail-closed contexts from raw values', () => {
    const eligible = buildEligibilityContext(
        {
            hasFocus: true,
            sessionLocked: false,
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
                    inputSourceType: 'xkb',
                    rawPurpose: PURPOSE.NORMAL,
                    rawHints: HINTS.NONE,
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

test('InputContextTracker starts unsure and requires both purpose and hints after focus_in', () => {
    const tracker = new InputContextTracker();
    const focus = { id: 'entry-1' };

    assert.equal(tracker.hasFocus(), false);
    assert.equal(isTrackerEligible(tracker), false);

    assert.deepEqual(tracker.focusIn(focus), { previousFocusLost: false, focusChanged: true });
    assert.equal(tracker.hasFocus(), true);
    assert.equal(isTrackerEligible(tracker), false);

    tracker.updateContentPurpose(PURPOSE.NORMAL);
    assert.equal(isTrackerEligible(tracker), false);

    tracker.updateContentHints(HINTS.NONE);
    assert.equal(isTrackerEligible(tracker), true);
});

test('InputContextTracker stays unsure when only hints arrive after focus_in', () => {
    const tracker = new InputContextTracker();
    tracker.focusIn({ id: 'entry-1' });
    tracker.updateContentHints(HINTS.NONE);

    assert.equal(isTrackerEligible(tracker), false);
});

test('updates reported before focus_in are preserved and sensitive values are never replaced with defaults', () => {
    const tracker = new InputContextTracker();

    tracker.updateContentPurpose(PURPOSE.PASSWORD);
    tracker.updateContentHints(HINTS.HIDDEN_TEXT);
    assert.equal(isTrackerEligible(tracker), false);

    tracker.focusIn({ id: 'password-1' });
    assert.deepEqual(tracker.getSnapshot(), {
        hasFocus: true,
        rawPurpose: PURPOSE.PASSWORD,
        rawHints: HINTS.HIDDEN_TEXT,
    });
    assert.equal(isTrackerEligible(tracker), false);

    // Even if hints later clear to NONE, the sensitive purpose reported before focus_in still blocks interception.
    tracker.updateContentHints(HINTS.NONE);
    assert.equal(isTrackerEligible(tracker), false);
});

test('sensitive hints before focus_in still block interception when normal purpose arrives after focus_in', () => {
    const tracker = new InputContextTracker();

    tracker.updateContentHints(HINTS.SENSITIVE_DATA);
    tracker.focusIn({ id: 'secret-1' });
    tracker.updateContentPurpose(PURPOSE.NORMAL);

    assert.equal(isTrackerEligible(tracker), false);
});

test('non-sensitive purpose and hints reported before focus_in become eligible on focus_in', () => {
    const tracker = new InputContextTracker();

    tracker.updateContentPurpose(PURPOSE.NORMAL);
    tracker.updateContentHints(HINTS.SPELLCHECK);
    assert.equal(isTrackerEligible(tracker), false);

    tracker.focusIn({ id: 'entry-1' });
    assert.equal(isTrackerEligible(tracker), true);
});

test('focus_out clears tracked purpose and hints so the next focus_in fails closed until updated', () => {
    const tracker = new InputContextTracker();

    tracker.focusIn({ id: 'entry-1' });
    tracker.updateContentPurpose(PURPOSE.NORMAL);
    tracker.updateContentHints(HINTS.NONE);
    assert.equal(isTrackerEligible(tracker), true);

    tracker.focusOut();
    assert.deepEqual(tracker.getSnapshot(), { hasFocus: false, rawPurpose: null, rawHints: null });
    assert.equal(isTrackerEligible(tracker), false);

    tracker.focusIn({ id: 'entry-2' });
    assert.deepEqual(tracker.getSnapshot(), { hasFocus: true, rawPurpose: null, rawHints: null });
    assert.equal(isTrackerEligible(tracker), false);
});

test('direct focus switch without focus_out clears stale state to unknown rather than normal defaults', () => {
    const tracker = new InputContextTracker();
    const first = { id: 'normal-entry' };
    const second = { id: 'password-entry' };

    tracker.focusIn(first);
    tracker.updateContentPurpose(PURPOSE.NORMAL);
    tracker.updateContentHints(HINTS.NONE);
    assert.equal(isTrackerEligible(tracker), true);

    assert.deepEqual(tracker.focusIn(second), { previousFocusLost: true, focusChanged: true });
    assert.deepEqual(tracker.getSnapshot(), { hasFocus: true, rawPurpose: null, rawHints: null });
    assert.equal(isTrackerEligible(tracker), false);

    // Even if a sensitive purpose was reported just before a direct switch, resetting to unknown still passes through.
    tracker.updateContentPurpose(PURPOSE.PASSWORD);
    assert.deepEqual(tracker.focusIn({ id: 'third-entry' }), { previousFocusLost: true, focusChanged: true });
    assert.deepEqual(tracker.getSnapshot(), { hasFocus: true, rawPurpose: null, rawHints: null });
    assert.equal(isTrackerEligible(tracker), false);
});

test('duplicate focus_in for the same focus preserves sensitive and normal state', () => {
    const tracker = new InputContextTracker();
    const passwordFocus = { id: 'password-entry' };

    tracker.focusIn(passwordFocus);
    tracker.updateContentPurpose(PURPOSE.PASSWORD);
    tracker.updateContentHints(HINTS.HIDDEN_TEXT);

    assert.deepEqual(tracker.focusIn(passwordFocus), { previousFocusLost: false, focusChanged: false });
    assert.deepEqual(tracker.getSnapshot(), {
        hasFocus: true,
        rawPurpose: PURPOSE.PASSWORD,
        rawHints: HINTS.HIDDEN_TEXT,
    });
    assert.equal(isTrackerEligible(tracker), false);
});

test('focusIn(null) clears active focus and dynamic sensitive or invalid updates fail closed', () => {
    const tracker = new InputContextTracker();
    const focus = { id: 'entry-1' };

    tracker.focusIn(focus);
    tracker.updateContentPurpose(PURPOSE.NORMAL);
    tracker.updateContentHints(HINTS.NONE);
    assert.equal(isTrackerEligible(tracker), true);

    // Dynamic switch to PIN blocks immediately.
    tracker.updateContentPurpose(PURPOSE.PIN);
    assert.equal(isTrackerEligible(tracker), false);

    // Invalid runtime value clears to null (unsure) rather than normal.
    tracker.updateContentPurpose(PURPOSE.NORMAL);
    assert.equal(isTrackerEligible(tracker), true);
    tracker.updateContentHints(undefined);
    assert.equal(isTrackerEligible(tracker), false);

    assert.deepEqual(tracker.focusIn(null), { previousFocusLost: true, focusChanged: true });
    assert.equal(tracker.hasFocus(), false);
    assert.equal(isTrackerEligible(tracker), false);
});
