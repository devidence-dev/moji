import assert from 'node:assert/strict';
import test from 'node:test';
import { ALLOWED_CONTENT_PURPOSES, hasSafeContentHints, isEligibleContext } from '../src/core/eligibility.js';

function baseContext(overrides = {}) {
    return {
        hasFocus: true,
        sessionLocked: false,
        composing: false,
        inputSourceType: 'xkb',
        contentPurpose: 'normal',
        contentHints: { hiddenText: false, sensitiveData: false },
        ...overrides,
    };
}

test('focused unlocked xkb non-sensitive contexts are eligible', () => {
    for (const purpose of ALLOWED_CONTENT_PURPOSES) {
        assert.equal(isEligibleContext(baseContext({ contentPurpose: purpose })), true, `purpose ${purpose}`);
    }
});

test('password, pin, terminal, sensitive, and hidden-text contexts are rejected', () => {
    assert.equal(isEligibleContext(baseContext({ contentPurpose: 'password' })), false);
    assert.equal(isEligibleContext(baseContext({ contentPurpose: 'pin' })), false);
    assert.equal(isEligibleContext(baseContext({ contentPurpose: 'terminal' })), false);
    assert.equal(ALLOWED_CONTENT_PURPOSES.has('terminal'), false);
    assert.equal(isEligibleContext(baseContext({ contentHints: { hiddenText: true, sensitiveData: false } })), false);
    assert.equal(isEligibleContext(baseContext({ contentHints: { hiddenText: false, sensitiveData: true } })), false);
});

test('unfocused, locked, and non-xkb input method contexts are rejected', () => {
    assert.equal(isEligibleContext(baseContext({ hasFocus: false })), false);
    assert.equal(isEligibleContext(baseContext({ sessionLocked: true })), false);
    assert.equal(isEligibleContext(baseContext({ inputSourceType: 'ibus' })), false);
    assert.equal(isEligibleContext(baseContext({ inputSourceType: '' })), false);
});

test('composing (dead key or Compose preedit) contexts are rejected', () => {
    assert.equal(isEligibleContext(baseContext({ composing: false })), true);
    assert.equal(isEligibleContext(baseContext({ composing: true })), false);
});

test('missing composing state fails closed', () => {
    assert.equal(isEligibleContext(baseContext({ composing: undefined })), false);
    assert.equal(isEligibleContext(baseContext({ composing: null })), false);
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
    assert.equal(hasSafeContentHints({ hiddenText: false }), false);
});
