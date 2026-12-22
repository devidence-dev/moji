import assert from 'node:assert/strict';
import test from 'node:test';
import {
    DEFAULT_HOLD_DELAY_MS,
    HoldSession,
    MAX_HOLD_DELAY_MS,
    MIN_HOLD_DELAY_MS,
    resolveHoldDelayMs,
    SESSION_STATE,
} from '../src/core/holdSession.js';

function press(keyId, character = null, extra = {}) {
    return { type: 'press', keyId, character, ...extra };
}

function release(keyId, character = null, extra = {}) {
    return { type: 'release', keyId, character, ...extra };
}

test('quick tap consumes press and release and commits once on release', () => {
    const session = new HoldSession();
    assert.equal(session.state, SESSION_STATE.IDLE);

    const down = session.handleKeyEvent(press(38, 'a'));
    assert.equal(down.consume, true);
    assert.deepEqual(down.actions, [{ type: 'armTimer', delayMs: DEFAULT_HOLD_DELAY_MS }]);
    assert.equal(session.state, SESSION_STATE.PENDING);

    const up = session.handleKeyEvent(release(38, 'a'));
    assert.equal(up.consume, true);
    assert.deepEqual(up.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'a' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
});

test('quick tap pairs press and release by keyId even when Shift is released first', () => {
    const session = new HoldSession();

    assert.equal(session.handleKeyEvent(press(50, null, { isModifier: true })).consume, false);
    const down = session.handleKeyEvent(press(57, 'N'));
    assert.equal(down.consume, true);
    assert.equal(session.state, SESSION_STATE.PENDING);

    // Releasing Shift does not disturb the pending uppercase N.
    const shiftUp = session.handleKeyEvent(release(50, null, { isModifier: true }));
    assert.equal(shiftUp.consume, false);
    assert.deepEqual(shiftUp.actions, []);
    assert.equal(session.state, SESSION_STATE.PENDING);

    // Hardware key 57 now reports lowercase 'n' after Shift release, still matches keyId 57.
    const up = session.handleKeyEvent(release(57, 'n'));
    assert.equal(up.consume, true);
    assert.deepEqual(up.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'N' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
});

test('unsupported key passes through on press, repeat, and release', () => {
    const session = new HoldSession();

    const down = session.handleKeyEvent(press(56, 'b'));
    assert.equal(down.consume, false);
    assert.deepEqual(down.actions, []);

    const repeat = session.handleKeyEvent(press(56, 'b', { isRepeat: true }));
    assert.equal(repeat.consume, false);
    assert.deepEqual(repeat.actions, []);

    const up = session.handleKeyEvent(release(56, 'b'));
    assert.equal(up.consume, false);
    assert.deepEqual(up.actions, []);
    assert.equal(session.state, SESSION_STATE.IDLE);
});

test('rapid rollover between two supported keys preserves order and consumes both releases', () => {
    const session = new HoldSession();

    const nDown = session.handleKeyEvent(press(57, 'n'));
    assert.equal(nDown.consume, true);
    assert.deepEqual(nDown.actions, [{ type: 'armTimer', delayMs: 500 }]);

    const oDown = session.handleKeyEvent(press(32, 'o'));
    assert.equal(oDown.consume, true);
    assert.deepEqual(oDown.actions, [
        { type: 'cancelTimer' },
        { type: 'commit', text: 'n' },
        { type: 'armTimer', delayMs: 500 },
    ]);
    assert.equal(session.state, SESSION_STATE.PENDING);

    // Releasing n first consumes n's release without disturbing pending o.
    const nUp = session.handleKeyEvent(release(57, 'n'));
    assert.equal(nUp.consume, true);
    assert.deepEqual(nUp.actions, []);
    assert.equal(session.state, SESSION_STATE.PENDING);

    const oUp = session.handleKeyEvent(release(32, 'o'));
    assert.equal(oUp.consume, true);
    assert.deepEqual(oUp.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'o' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
});

test('rapid rollover releasing second key before first still consumes first release in idle', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(57, 'n'));
    session.handleKeyEvent(press(32, 'o'));

    const oUp = session.handleKeyEvent(release(32, 'o'));
    assert.equal(oUp.consume, true);
    assert.deepEqual(oUp.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'o' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    const nUp = session.handleKeyEvent(release(57, 'n'));
    assert.equal(nUp.consume, true);
    assert.deepEqual(nUp.actions, []);
});

test('rapid rollover from supported key to unsupported key commits pending and passes second key through', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(38, 'a'));
    const bDown = session.handleKeyEvent(press(56, 'b'));
    assert.equal(bDown.consume, false);
    assert.deepEqual(bDown.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'a' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    // Release of a is still consumed; release of b passes through.
    assert.equal(session.handleKeyEvent(release(38, 'a')).consume, true);
    assert.equal(session.handleKeyEvent(release(56, 'b')).consume, false);
});

test('holding opens picker on timeout and keeps picker open after trigger key release', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(30, 'u'));
    const shown = session.handleTimeout();
    assert.deepEqual(shown.actions, [
        { type: 'show', base: 'u', variants: ['û', 'ü', 'ù', 'ú', 'ū'], selectedIndex: 0 },
    ]);
    assert.equal(session.state, SESSION_STATE.OPEN);
    assert.equal(session.selectedIndex, 0);

    // Releasing u consumes the release and keeps the picker open.
    const up = session.handleKeyEvent(release(30, 'u'));
    assert.equal(up.consume, true);
    assert.deepEqual(up.actions, []);
    assert.equal(session.state, SESSION_STATE.OPEN);
});

test('number selection inserts matching variant, closes picker, and consumes number press and release', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const select = session.handleKeyEvent(press(10, '1', { pickerDigit: 1 }));
    assert.equal(select.consume, true);
    assert.deepEqual(select.actions, [{ type: 'commit', text: 'è' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    const releaseOne = session.handleKeyEvent(release(10, '1'));
    assert.equal(releaseOne.consume, true);
    assert.deepEqual(releaseOne.actions, []);
});

test('Shift+1 while picker for e is open selects variant by physical key without starting a new session for !', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const select = session.handleKeyEvent(press(10, '!', { pickerDigit: 1 }));
    assert.equal(select.consume, true);
    assert.deepEqual(select.actions, [{ type: 'commit', text: 'è' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    const releaseOne = session.handleKeyEvent(release(10, '!'));
    assert.equal(releaseOne.consume, true);
    assert.deepEqual(releaseOne.actions, []);
});

test('AZERTY-like unshifted number key and keypad digits select picker variants via pickerDigit', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const azertySelect = session.handleKeyEvent(press(10, '&', { pickerDigit: 1 }));
    assert.equal(azertySelect.consume, true);
    assert.deepEqual(azertySelect.actions, [{ type: 'commit', text: 'è' }, { type: 'hide' }]);
    assert.equal(session.handleKeyEvent(release(10, '&')).consume, true);

    session.handleKeyEvent(press(30, 'u'));
    session.handleTimeout();
    session.handleKeyEvent(release(30, 'u'));

    const keypadSelect = session.handleKeyEvent(press(88, '2', { pickerDigit: 2 }));
    assert.equal(keypadSelect.consume, true);
    assert.deepEqual(keypadSelect.actions, [{ type: 'commit', text: 'ü' }, { type: 'hide' }]);
    assert.equal(session.handleKeyEvent(release(88, '2')).consume, true);
});

test('out-of-range shifted number key acts as non-matching and ineligible modifiers still pass through', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const outOfRange = session.handleKeyEvent(press(18, '(', { pickerDigit: 9 }));
    assert.equal(outOfRange.consume, false);
    assert.deepEqual(outOfRange.actions, [{ type: 'commit', text: 'e' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const ctrlShiftOne = session.handleKeyEvent(press(10, '!', { pickerDigit: 1, modifiersEligible: false }));
    assert.equal(ctrlShiftOne.consume, false);
    assert.deepEqual(ctrlShiftOne.actions, [{ type: 'commit', text: 'e' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    // In idle, Shift+1 still starts a pending session for '!'.
    const idleBang = session.handleKeyEvent(press(10, '!', { pickerDigit: 1 }));
    assert.equal(idleBang.consume, true);
    assert.deepEqual(idleBang.actions, [{ type: 'armTimer', delayMs: DEFAULT_HOLD_DELAY_MS }]);
    assert.equal(session.state, SESSION_STATE.PENDING);
});

test('Left and Right navigate variants with wrapping and Enter or Space confirms selection', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(30, 'u'));
    session.handleTimeout();
    session.handleKeyEvent(release(30, 'u'));

    const right = session.handleKeyEvent(press(114, null, { specialKey: 'Right' }));
    assert.equal(right.consume, true);
    assert.deepEqual(right.actions, [{ type: 'move', selectedIndex: 1 }]);
    assert.equal(session.selectedIndex, 1);
    assert.equal(session.handleKeyEvent(release(114)).consume, true);

    // Wrapping left back to 4 (last variant of 'u').
    const wrapRight = session.handleKeyEvent(press(114, null, { specialKey: 'Right' }));
    assert.deepEqual(wrapRight.actions, [{ type: 'move', selectedIndex: 2 }]);
    assert.equal(session.selectedIndex, 2);

    // Move left back to index 1 ('ü').
    const wrapLeft = session.handleKeyEvent(press(113, null, { specialKey: 'Left' }));
    assert.deepEqual(wrapLeft.actions, [{ type: 'move', selectedIndex: 1 }]);
    assert.equal(session.selectedIndex, 1);

    const confirm = session.handleKeyEvent(press(36, null, { specialKey: 'Enter' }));
    assert.equal(confirm.consume, true);
    assert.deepEqual(confirm.actions, [{ type: 'commit', text: 'ü' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
    assert.equal(session.handleKeyEvent(release(36)).consume, true);
});

test('Space confirms selected variant and Left/Right on single-variant picker still consumes key', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(61, '?'));
    session.handleTimeout();
    session.handleKeyEvent(release(61, '?'));

    const move = session.handleKeyEvent(press(114, null, { specialKey: 'Right' }));
    assert.equal(move.consume, true);
    assert.deepEqual(move.actions, []);
    assert.equal(session.selectedIndex, 0);

    const confirm = session.handleKeyEvent(press(65, ' ', { specialKey: 'Space' }));
    assert.equal(confirm.consume, true);
    assert.deepEqual(confirm.actions, [{ type: 'commit', text: '¿' }, { type: 'hide' }]);
    assert.equal(session.handleKeyEvent(release(65, ' ')).consume, true);
});

test('Escape commits plain character, closes picker, and consumes Escape release', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(38, 'a'));
    session.handleTimeout();
    session.handleKeyEvent(release(38, 'a'));

    const esc = session.handleKeyEvent(press(9, null, { specialKey: 'Escape' }));
    assert.equal(esc.consume, true);
    assert.deepEqual(esc.actions, [{ type: 'commit', text: 'a' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
    assert.equal(session.handleKeyEvent(release(9)).consume, true);
});

test('unsupported key or out-of-range digit while open commits plain char and passes through', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const other = session.handleKeyEvent(press(18, '9', { pickerDigit: 9 }));
    assert.equal(other.consume, false);
    assert.deepEqual(other.actions, [{ type: 'commit', text: 'e' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
});

test('another supported key while open commits plain char, closes picker, and starts pending', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const next = session.handleKeyEvent(press(57, 'n'));
    assert.equal(next.consume, true);
    assert.deepEqual(next.actions, [
        { type: 'commit', text: 'e' },
        { type: 'hide' },
        { type: 'armTimer', delayMs: 500 },
    ]);
    assert.equal(session.state, SESSION_STATE.PENDING);

    const nUp = session.handleKeyEvent(release(57, 'n'));
    assert.deepEqual(nUp.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'n' }]);
});

test('repeats of the held key while pending or open are consumed without disrupting the session', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(30, 'u'));
    const pendingRepeat = session.handleKeyEvent(press(30, 'u', { isRepeat: true }));
    assert.equal(pendingRepeat.consume, true);
    assert.deepEqual(pendingRepeat.actions, []);
    assert.equal(session.state, SESSION_STATE.PENDING);

    session.handleTimeout();
    const openRepeat = session.handleKeyEvent(press(30, 'u', { isRepeat: true }));
    assert.equal(openRepeat.consume, true);
    assert.deepEqual(openRepeat.actions, []);
    assert.equal(session.state, SESSION_STATE.OPEN);

    // Selecting while still holding u, then receiving a trailing repeat of u in idle, consumes it.
    session.handleKeyEvent(press(11, '2', { pickerDigit: 2 }));
    assert.equal(session.state, SESSION_STATE.IDLE);
    const trailingRepeat = session.handleKeyEvent(press(30, 'u', { isRepeat: true }));
    assert.equal(trailingRepeat.consume, true);
    assert.deepEqual(trailingRepeat.actions, []);

    assert.equal(session.handleKeyEvent(release(11, '2')).consume, true);
    assert.equal(session.handleKeyEvent(release(30, 'u')).consume, true);
});

test('a fresh press of the same key after releasing it while open commits plain char and continues typing', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(38, 'a'));
    session.handleTimeout();
    session.handleKeyEvent(release(38, 'a'));

    const secondA = session.handleKeyEvent(press(38, 'a'));
    assert.equal(secondA.consume, true);
    assert.deepEqual(secondA.actions, [
        { type: 'commit', text: 'a' },
        { type: 'hide' },
        { type: 'armTimer', delayMs: 500 },
    ]);
    assert.equal(session.state, SESSION_STATE.PENDING);
});

test('ineligible modifiers pass through in idle and do not trigger picker controls while open', () => {
    const session = new HoldSession();

    const ctrlA = session.handleKeyEvent(press(38, 'a', { modifiersEligible: false }));
    assert.equal(ctrlA.consume, false);
    assert.deepEqual(ctrlA.actions, []);

    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));

    const ctrlOne = session.handleKeyEvent(press(10, '1', { modifiersEligible: false }));
    assert.equal(ctrlOne.consume, false);
    assert.deepEqual(ctrlOne.actions, [{ type: 'commit', text: 'e' }, { type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
});

test('focus loss discards pending and open sessions without inserting text and clears consumed keys', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(38, 'a'));
    const pendingDiscard = session.handleFocusOut();
    assert.deepEqual(pendingDiscard.actions, [{ type: 'cancelTimer' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
    assert.equal(session.handleKeyEvent(release(38, 'a')).consume, false);

    session.handleKeyEvent(press(30, 'u'));
    session.handleTimeout();
    const openDiscard = session.handleFocusOut();
    assert.deepEqual(openDiscard.actions, [{ type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
    assert.equal(session.handleKeyEvent(release(30, 'u')).consume, false);

    // Focus loss also clears consumed keys retained in idle after confirmation.
    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));
    session.handleKeyEvent(press(10, '1', { pickerDigit: 1 }));
    assert.deepEqual(session.handleFocusOut().actions, []);
    assert.equal(session.handleKeyEvent(release(10, '1')).consume, false);
});

test('reset keeps pending session alive, hides open picker, and keeps consumed keys', () => {
    const session = new HoldSession();

    assert.deepEqual(session.handleTimeout().actions, []);
    assert.deepEqual(session.handleReset().actions, []);

    // Reset while pending does not discard the hold; quick release still commits the plain letter.
    session.handleKeyEvent(press(57, 'n'));
    assert.deepEqual(session.handleReset().actions, []);
    assert.equal(session.state, SESSION_STATE.PENDING);
    const nUp = session.handleKeyEvent(release(57, 'n'));
    assert.equal(nUp.consume, true);
    assert.deepEqual(nUp.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'n' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    // Reset while pending also lets timeout still open the picker.
    session.handleKeyEvent(press(30, 'u'));
    assert.deepEqual(session.handleReset().actions, []);
    assert.equal(session.state, SESSION_STATE.PENDING);
    assert.deepEqual(session.handleTimeout().actions, [
        { type: 'show', base: 'u', variants: ['û', 'ü', 'ù', 'ú', 'ū'], selectedIndex: 0 },
    ]);
    assert.equal(session.state, SESSION_STATE.OPEN);

    // Reset while open hides the picker and keeps consumed keys.
    assert.deepEqual(session.handleReset().actions, [{ type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
    assert.equal(session.handleKeyEvent(release(30, 'u')).consume, true);

    // A reset triggered during picker confirmation still consumes the confirming key's release.
    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));
    session.handleKeyEvent(press(10, '1', { pickerDigit: 1 }));
    assert.deepEqual(session.handleReset().actions, []);
    assert.equal(session.handleKeyEvent(release(10, '1')).consume, true);
});

test('discard commits the pending plain character, clears the session, and keeps consumed keys', () => {
    const session = new HoldSession();

    assert.deepEqual(session.handleDiscard().actions, []);

    session.handleKeyEvent(press(57, 'n'));
    assert.deepEqual(session.handleDiscard().actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'n' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
    assert.deepEqual(session.handleTimeout().actions, []);
    assert.equal(session.handleKeyEvent(press(57, 'n', { isRepeat: true })).consume, true);
    assert.equal(session.handleKeyEvent(release(57, 'n')).consume, true);

    session.handleKeyEvent(press(57, 'n'));
    session.handleTimeout();
    assert.deepEqual(session.handleDiscard().actions, [{ type: 'hide' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
    assert.equal(session.handleKeyEvent(release(57, 'n')).consume, true);
});

test('discard of a pending key commits it once and its later release is consumed without a second commit', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(38, 'a'));
    const discard = session.handleDiscard();
    assert.deepEqual(discard.actions, [{ type: 'cancelTimer' }, { type: 'commit', text: 'a' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);

    const up = session.handleKeyEvent(release(38, 'a'));
    assert.equal(up.consume, true);
    assert.deepEqual(up.actions, []);
});

// Dropping the pending char on focus-out is intentional: it cannot be committed to the new client.
test('focus loss on a pending key drops it without committing', () => {
    const session = new HoldSession();

    session.handleKeyEvent(press(38, 'a'));
    assert.deepEqual(session.handleFocusOut().actions, [{ type: 'cancelTimer' }]);
    assert.equal(session.state, SESSION_STATE.IDLE);
});

test('fresh non-repeat key press drops a stale consumed-key entry so its later release passes through', () => {
    const session = new HoldSession();

    // Key 10 is consumed by picker confirmation and its release is never seen (stale entry).
    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));
    session.handleKeyEvent(press(10, '1', { pickerDigit: 1 }));

    // A fresh non-repeat press of key 10 in idle passes through and drops the stale entry.
    const freshOne = session.handleKeyEvent(press(10, '1', { pickerDigit: 1 }));
    assert.equal(freshOne.consume, false);
    assert.equal(session.handleKeyEvent(press(10, '1', { isRepeat: true, pickerDigit: 1 })).consume, false);
    assert.equal(session.handleKeyEvent(release(10, '1')).consume, false);

    // Same when a consumed key is kept across a discard and later pressed with an ineligible modifier (e.g. Ctrl+a).
    session.handleKeyEvent(press(38, 'a'));
    session.handleDiscard();
    const ctrlA = session.handleKeyEvent(press(38, 'a', { modifiersEligible: false }));
    assert.equal(ctrlA.consume, false);
    assert.equal(session.handleKeyEvent(release(38, 'a')).consume, false);

    // Same when rolling over from a pending key to a pass-through key that had a stale entry.
    session.handleKeyEvent(press(26, 'e'));
    session.handleTimeout();
    session.handleKeyEvent(release(26, 'e'));
    session.handleKeyEvent(press(10, '1', { pickerDigit: 1 }));
    session.handleReset();
    session.handleKeyEvent(press(38, 'a'));
    const rolloverOne = session.handleKeyEvent(press(10, '1', { pickerDigit: 1 }));
    assert.equal(rolloverOne.consume, false);
    assert.equal(session.handleKeyEvent(release(10, '1')).consume, false);
    assert.equal(session.handleKeyEvent(release(38, 'a')).consume, true);
});

test('resolveHoldDelayMs rounds, clamps, and falls back to default', () => {
    assert.equal(resolveHoldDelayMs(500), 500);
    assert.equal(resolveHoldDelayMs(325.4), 325);
    assert.equal(resolveHoldDelayMs(50), MIN_HOLD_DELAY_MS);
    assert.equal(resolveHoldDelayMs(2500), MAX_HOLD_DELAY_MS);
    assert.equal(resolveHoldDelayMs(Number.NaN), DEFAULT_HOLD_DELAY_MS);
    assert.equal(resolveHoldDelayMs(null), DEFAULT_HOLD_DELAY_MS);
    assert.equal(resolveHoldDelayMs(undefined), DEFAULT_HOLD_DELAY_MS);
});

test('setHoldDelayMs updates the armTimer delay for subsequent holds', () => {
    const session = new HoldSession({ holdDelayMs: 350 });
    assert.deepEqual(session.handleKeyEvent(press(38, 'a')).actions, [{ type: 'armTimer', delayMs: 350 }]);
    session.handleKeyEvent(release(38, 'a'));

    session.setHoldDelayMs(750);
    assert.deepEqual(session.handleKeyEvent(press(38, 'a')).actions, [{ type: 'armTimer', delayMs: 750 }]);
    session.handleKeyEvent(release(38, 'a'));

    session.setHoldDelayMs(Number.NaN);
    assert.deepEqual(session.handleKeyEvent(press(38, 'a')).actions, [
        { type: 'armTimer', delayMs: DEFAULT_HOLD_DELAY_MS },
    ]);
});
