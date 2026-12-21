import assert from 'node:assert/strict';
import test from 'node:test';
import { AccentController } from '../src/application/accentController.js';
import { DEFAULT_HOLD_DELAY_MS, HoldSession } from '../src/core/holdSession.js';

function createHarness({
    session = new HoldSession(),
    cursorRect = null,
    failEnable = false,
    picker: pickerOverride = null,
} = {}) {
    const trace = [];
    const activeTimers = new Map();
    let nextTimerId = 1;
    let handlers = null;
    let currentCursorRect = cursorRect;

    const inputHook = {
        enable() {
            trace.push('hook:enable');
            if (failEnable) throw new Error('enable failed');
        },
        commit(text) {
            trace.push(`hook:commit:${text}`);
        },
        getCursorRect() {
            trace.push('hook:getCursorRect');
            return currentCursorRect ? { ...currentCursorRect } : null;
        },
        destroy() {
            trace.push('hook:destroy');
        },
    };

    const picker = pickerOverride ?? {
        show(variants, selectedIndex, rect) {
            trace.push({ op: 'picker:show', variants: [...variants], selectedIndex, cursorRect: rect });
        },
        move(selectedIndex) {
            trace.push(`picker:move:${selectedIndex}`);
        },
        hide() {
            trace.push('picker:hide');
        },
        destroy() {
            trace.push('picker:destroy');
        },
    };

    const timer = {
        add(delayMs, callback) {
            const id = nextTimerId++;
            activeTimers.set(id, { delayMs, callback });
            trace.push(`timer:add:${id}:${delayMs}`);
            return id;
        },
        remove(id) {
            activeTimers.delete(id);
            trace.push(`timer:remove:${id}`);
        },
    };

    const controller = new AccentController({
        createInputHook(hookHandlers) {
            handlers = hookHandlers;
            return inputHook;
        },
        session,
        picker,
        timer,
    });

    return {
        controller,
        trace,
        activeTimers,
        get handlers() {
            return handlers;
        },
        setCursorRect(rect) {
            currentCursorRect = rect;
        },
        fireTimer(id) {
            const entry = activeTimers.get(id);
            assert.ok(entry, `Expected active timer ${id}`);
            activeTimers.delete(id);
            entry.callback();
        },
        filterKey(event) {
            const consumed = handlers.onKeyEvent(event);
            trace.push(`filter:return:${consumed}`);
            return consumed;
        },
    };
}

function press(keyId, character = null, extra = {}) {
    return { type: 'press', keyId, character, ...extra };
}

function release(keyId, character = null, extra = {}) {
    return { type: 'release', keyId, character, ...extra };
}

test('runs all session actions in order and commits before key filter returns', () => {
    const cursorRect = { x: 100, y: 200, width: 2, height: 18 };
    const harness = createHarness({ cursorRect });
    harness.controller.enable();
    harness.trace.length = 0;

    // Press u -> armTimer, then timeout -> show with cursor rectangle.
    assert.equal(harness.filterKey(press(30, 'u')), true);
    assert.deepEqual(harness.trace, [`timer:add:1:${DEFAULT_HOLD_DELAY_MS}`, 'filter:return:true']);

    harness.trace.length = 0;
    harness.fireTimer(1);
    assert.deepEqual(harness.trace, [
        'hook:getCursorRect',
        { op: 'picker:show', variants: ['û', 'ü', 'ù', 'ú', 'ū'], selectedIndex: 0, cursorRect },
    ]);

    // Move selection right, then confirm with Enter -> commit runs before hide and before filter returns.
    harness.trace.length = 0;
    assert.equal(harness.filterKey(release(30, 'u')), true);
    assert.equal(harness.filterKey(press(114, null, { specialKey: 'Right' })), true);
    assert.equal(harness.filterKey(press(36, null, { specialKey: 'Enter' })), true);
    assert.deepEqual(harness.trace, [
        'filter:return:true',
        'picker:move:1',
        'filter:return:true',
        'hook:commit:ü',
        'picker:hide',
        'filter:return:true',
    ]);
});

test('rollover to unsupported key cancels timer and commits strictly before filter returns false', () => {
    const harness = createHarness();
    harness.controller.enable();
    harness.trace.length = 0;

    assert.equal(harness.filterKey(press(38, 'a')), true);
    assert.equal(harness.filterKey(press(56, 'b')), false);

    assert.deepEqual(harness.trace, [
        `timer:add:1:${DEFAULT_HOLD_DELAY_MS}`,
        'filter:return:true',
        'timer:remove:1',
        'hook:commit:a',
        'filter:return:false',
    ]);
    assert.equal(harness.activeTimers.size, 0);
});

test('rollover between supported keys cancels previous timer, commits, then arms a single new timer', () => {
    const harness = createHarness();
    harness.controller.enable();
    harness.trace.length = 0;

    assert.equal(harness.filterKey(press(57, 'n')), true);
    assert.equal(harness.filterKey(press(32, 'o')), true);

    assert.deepEqual(harness.trace, [
        `timer:add:1:${DEFAULT_HOLD_DELAY_MS}`,
        'filter:return:true',
        'timer:remove:1',
        'hook:commit:n',
        `timer:add:2:${DEFAULT_HOLD_DELAY_MS}`,
        'filter:return:true',
    ]);
    assert.deepEqual([...harness.activeTimers.keys()], [2]);
});

test('typing another key while picker is open commits plain char and hides before filter returns false', () => {
    const harness = createHarness();
    harness.controller.enable();

    harness.filterKey(press(26, 'e'));
    harness.fireTimer(1);
    harness.filterKey(release(26, 'e'));
    harness.trace.length = 0;

    assert.equal(harness.filterKey(press(53, 'x')), false);
    assert.deepEqual(harness.trace, ['hook:commit:e', 'picker:hide', 'filter:return:false']);
});

test('owns a single timer: re-arming without cancelTimer replaces previous timer', () => {
    const fakeSession = {
        handleKeyEvent(event) {
            return { consume: true, actions: [{ type: 'armTimer', delayMs: event.delayMs }] };
        },
        handleTimeout() {
            return { actions: [{ type: 'show', base: 'a', variants: ['á'], selectedIndex: 0 }] };
        },
        handleFocusOut() {
            return { actions: [] };
        },
        handleReset() {
            return { actions: [] };
        },
        handleDiscard() {
            return { actions: [] };
        },
    };

    const harness = createHarness({ session: fakeSession });
    harness.controller.enable();
    harness.trace.length = 0;

    harness.filterKey({ type: 'press', keyId: 1, delayMs: 250 });
    harness.filterKey({ type: 'press', keyId: 2, delayMs: 500 });

    assert.deepEqual(harness.trace, [
        'timer:add:1:250',
        'filter:return:true',
        'timer:remove:1',
        'timer:add:2:500',
        'filter:return:true',
    ]);
    assert.deepEqual([...harness.activeTimers.keys()], [2]);

    // Firing timer 2 opens the picker; subsequent destroy must not remove already-fired timer 2.
    harness.trace.length = 0;
    harness.fireTimer(2);
    assert.equal(harness.trace[0], 'hook:getCursorRect');
    assert.equal(harness.trace[1].op, 'picker:show');

    harness.trace.length = 0;
    harness.controller.destroy();
    assert.deepEqual(harness.trace, ['hook:destroy', 'picker:destroy']);
});

test('focus out discards, reset keeps pending timer and hides open picker, and discard cancels or hides', () => {
    const harness = createHarness();
    harness.controller.enable();

    // Focus out cancels pending timer.
    harness.filterKey(press(38, 'a'));
    harness.trace.length = 0;
    harness.handlers.onFocusOut();
    assert.deepEqual(harness.trace, ['timer:remove:1']);
    assert.equal(harness.activeTimers.size, 0);

    // Reset keeps pending timer intact; releasing still commits the plain letter.
    harness.filterKey(press(38, 'a'));
    harness.trace.length = 0;
    harness.handlers.onReset();
    assert.deepEqual(harness.trace, []);
    assert.deepEqual([...harness.activeTimers.keys()], [2]);
    harness.filterKey(release(38, 'a'));
    assert.deepEqual(harness.trace, ['timer:remove:2', 'hook:commit:a', 'filter:return:true']);

    // Reset keeps pending timer intact so firing it still opens the picker; reset while open hides it.
    harness.filterKey(press(30, 'u'));
    harness.trace.length = 0;
    harness.handlers.onReset();
    assert.deepEqual(harness.trace, []);
    assert.deepEqual([...harness.activeTimers.keys()], [3]);
    harness.fireTimer(3);
    harness.trace.length = 0;
    harness.handlers.onReset();
    assert.deepEqual(harness.trace, ['picker:hide']);

    // Discard cancels pending timer and commits the pending plain letter; it hides open picker.
    harness.filterKey(press(57, 'n'));
    harness.trace.length = 0;
    harness.handlers.onDiscard();
    assert.deepEqual(harness.trace, ['timer:remove:4', 'hook:commit:n']);
    assert.equal(harness.activeTimers.size, 0);

    harness.filterKey(press(30, 'u'));
    harness.fireTimer(5);
    harness.trace.length = 0;
    harness.handlers.onDiscard();
    assert.deepEqual(harness.trace, ['picker:hide']);
});

test('destroy cancels active timer, destroys hook and picker, is idempotent, and ignores late events', () => {
    const harness = createHarness();
    harness.controller.enable();

    harness.filterKey(press(38, 'a'));
    harness.trace.length = 0;

    harness.controller.destroy();
    assert.deepEqual(harness.trace, ['timer:remove:1', 'hook:commit:a', 'hook:destroy', 'picker:destroy']);
    assert.equal(harness.activeTimers.size, 0);

    // Second destroy and late events do nothing.
    harness.trace.length = 0;
    harness.controller.destroy();
    assert.equal(harness.handlers.onKeyEvent(press(38, 'a')), false);
    harness.handlers.onFocusOut();
    harness.handlers.onReset();
    harness.handlers.onDiscard();
    assert.deepEqual(harness.trace, []);
});

test('destroy while picker is open hides it without committing and without removing fired timer', () => {
    const harness = createHarness();
    harness.controller.enable();

    harness.filterKey(press(30, 'u'));
    harness.fireTimer(1);
    harness.trace.length = 0;

    harness.controller.destroy();
    assert.deepEqual(harness.trace, ['picker:hide', 'hook:destroy', 'picker:destroy']);
});

test('destroy commits pending key before hook destroy and leaves no timer behind', () => {
    const harness = createHarness();
    harness.controller.enable();

    assert.equal(harness.filterKey(press(38, 'a')), true);
    harness.trace.length = 0;

    harness.controller.destroy();
    const commitIndex = harness.trace.indexOf('hook:commit:a');
    const destroyIndex = harness.trace.indexOf('hook:destroy');
    assert.ok(commitIndex !== -1, 'Expected pending key to be committed');
    assert.ok(commitIndex < destroyIndex, 'Commit must happen before hook destroy');
    assert.equal(harness.activeTimers.size, 0);
});

test('a throwing picker action does not abort the key handler and the digit still commits', () => {
    const errors = [];
    const originalError = console.error;
    console.error = (...args) => errors.push(args);
    try {
        const picker = {
            show() {},
            move() {},
            hide() {
                throw new Error('hide failed');
            },
            destroy() {},
        };
        const harness = createHarness({ picker });
        harness.controller.enable();

        harness.filterKey(press(30, 'u'));
        harness.fireTimer(1);
        harness.trace.length = 0;

        let consumed = null;
        assert.doesNotThrow(() => {
            consumed = harness.handlers.onKeyEvent(press(3, '2', { pickerDigit: 2 }));
        });
        assert.equal(consumed, true);
        assert.ok(harness.trace.includes('hook:commit:ü'), 'Expected variant to be committed');
        assert.equal(errors.length, 1);
        assert.equal(errors[0][0], 'Moji: action failed');
        assert.equal(errors[0][1], 'hide');
    } finally {
        console.error = originalError;
    }
});

test('failed enable leaves controller inactive and passes through events', () => {
    const harness = createHarness({ failEnable: true });
    assert.throws(() => harness.controller.enable(), /enable failed/);

    harness.trace.length = 0;
    assert.equal(harness.handlers.onKeyEvent(press(38, 'a')), false);
    assert.deepEqual(harness.trace, []);
});
