import assert from 'node:assert/strict';
import test from 'node:test';
import {
    ALLOWED_CONTENT_PURPOSES,
    hasSafeContentHints,
    isEligibleContext,
    isEligibleModifiers,
} from '../src/core/eligibility.js';

function baseContext(overrides = {}) {
    return {
        hasFocus: true,
        sessionLocked: false,
        inputSourceType: 'xkb',
        contentPurpose: 'normal',
        contentHints: { hiddenText: false, sensitiveData: false, unknown: false },
        ...overrides,
    };
}

function baseModifiers(overrides = {}) {
    return {
        shift: false,
        capsLock: false,
        numLock: false,
        altGr: false,
        ctrl: false,
        alt: false,
        super: false,
        meta: false,
        hyper: false,
        unknown: false,
        ...overrides,
    };
}

test('focused unlocked xkb non-sensitive contexts are eligible', () => {
    for (const purpose of ALLOWED_CONTENT_PURPOSES) {
        assert.equal(isEligibleContext(baseContext({ contentPurpose: purpose })), true, `purpose ${purpose}`);
    }
});

test('password, pin, sensitive, and hidden-text contexts are rejected', () => {
    assert.equal(isEligibleContext(baseContext({ contentPurpose: 'password' })), false);
    assert.equal(isEligibleContext(baseContext({ contentPurpose: 'pin' })), false);
    assert.equal(
        isEligibleContext(baseContext({ contentHints: { hiddenText: true, sensitiveData: false, unknown: false } })),
        false,
    );
    assert.equal(
        isEligibleContext(baseContext({ contentHints: { hiddenText: false, sensitiveData: true, unknown: false } })),
        false,
    );
});

test('unfocused, locked, and non-xkb input method contexts are rejected', () => {
    assert.equal(isEligibleContext(baseContext({ hasFocus: false })), false);
    assert.equal(isEligibleContext(baseContext({ sessionLocked: true })), false);
    assert.equal(isEligibleContext(baseContext({ inputSourceType: 'ibus' })), false);
    assert.equal(isEligibleContext(baseContext({ inputSourceType: '' })), false);
});

test('unknown or missing context values fail closed and pass through', () => {
    assert.equal(isEligibleContext(null), false);
    assert.equal(isEligibleContext(undefined), false);
    assert.equal(isEligibleContext({}), false);
    assert.equal(isEligibleContext(baseContext({ hasFocus: undefined })), false);
    assert.equal(isEligibleContext(baseContext({ sessionLocked: undefined })), false);
    assert.equal(isEligibleContext(baseContext({ inputSourceType: null })), false);
    assert.equal(isEligibleContext(baseContext({ contentPurpose: 'custom-unknown' })), false);
    assert.equal(isEligibleContext(baseContext({ contentPurpose: null })), false);
    assert.equal(isEligibleContext(baseContext({ contentHints: null })), false);
    assert.equal(
        isEligibleContext(baseContext({ contentHints: { hiddenText: false, sensitiveData: false, unknown: true } })),
        false,
    );
    assert.equal(hasSafeContentHints({ hiddenText: false }), false);
});

test('Shift, Caps Lock, Num Lock, and AltGr modifiers are allowed', () => {
    assert.equal(isEligibleModifiers(baseModifiers()), true);
    assert.equal(isEligibleModifiers(baseModifiers({ shift: true })), true);
    assert.equal(isEligibleModifiers(baseModifiers({ capsLock: true })), true);
    assert.equal(isEligibleModifiers(baseModifiers({ numLock: true })), true);
    assert.equal(isEligibleModifiers(baseModifiers({ altGr: true })), true);
    assert.equal(isEligibleModifiers(baseModifiers({ shift: true, capsLock: true, numLock: true, altGr: true })), true);
});

test('Ctrl, Alt, Super, Meta, Hyper, and unknown or missing modifiers are rejected', () => {
    assert.equal(isEligibleModifiers(baseModifiers({ ctrl: true })), false);
    assert.equal(isEligibleModifiers(baseModifiers({ alt: true })), false);
    assert.equal(isEligibleModifiers(baseModifiers({ super: true })), false);
    assert.equal(isEligibleModifiers(baseModifiers({ meta: true })), false);
    assert.equal(isEligibleModifiers(baseModifiers({ hyper: true })), false);
    assert.equal(isEligibleModifiers(baseModifiers({ unknown: true })), false);
    assert.equal(isEligibleModifiers(null), false);
    assert.equal(isEligibleModifiers(undefined), false);
    assert.equal(isEligibleModifiers({}), false);
});
