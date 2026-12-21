import assert from 'node:assert/strict';
import test from 'node:test';
import { computePickerPosition, isUsableCursorRect } from '../src/core/placement.js';

const PRIMARY = Object.freeze({ x: 0, y: 0, width: 1920, height: 1080 });
const RIGHT_SECOND = Object.freeze({ x: 1920, y: 0, width: 1920, height: 1080 });
const LEFT_SECOND = Object.freeze({ x: -1280, y: 120, width: 1280, height: 720 });
const PICKER_WIDTH = 240;
const PICKER_HEIGHT = 60;

test('isUsableCursorRect accepts valid carets including zero-width GTK4 carets', () => {
    assert.equal(isUsableCursorRect({ x: 400, y: 300, width: 2, height: 18 }), true);
    assert.equal(isUsableCursorRect({ x: 400, y: 300, width: 0, height: 17 }), true);
    assert.equal(isUsableCursorRect({ x: 0, y: 0, width: 1, height: 16 }), true);
});

test('isUsableCursorRect rejects null, non-objects, non-finite, negative and 0x0 rects', () => {
    assert.equal(isUsableCursorRect(null), false);
    assert.equal(isUsableCursorRect(undefined), false);
    assert.equal(isUsableCursorRect('rect'), false);
    assert.equal(isUsableCursorRect({ x: 0, y: 0, width: 0, height: 0 }), false);
    // Non-zero 0x0 placeholder emitted by Firefox, Ptyxis, and St.Entry.
    assert.equal(isUsableCursorRect({ x: 320, y: 70, width: 0, height: 0 }), false);
    assert.equal(isUsableCursorRect({ x: 100, y: 100, width: -2, height: 16 }), false);
    assert.equal(isUsableCursorRect({ x: 100, y: 100, width: 2, height: -16 }), false);
    assert.equal(isUsableCursorRect({ x: Number.NaN, y: 100, width: 2, height: 16 }), false);
    assert.equal(isUsableCursorRect({ x: 100, y: Number.POSITIVE_INFINITY, width: 2, height: 16 }), false);
    assert.equal(isUsableCursorRect({ x: 100, y: 100, width: Number.NaN, height: 16 }), false);
    assert.equal(isUsableCursorRect({ x: 100, y: 100, width: 2, height: Number.NEGATIVE_INFINITY }), false);
});

test('computePickerPosition places picker centred above cursor when there is room', () => {
    const pos = computePickerPosition({
        cursorRect: { x: 500, y: 400, width: 4, height: 20 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // centerX = 502, rawX = 502 - 120 = 382; aboveY = 400 - 60 - 8 = 332
    assert.deepEqual(pos, { x: 382, y: 332 });
});

test('computePickerPosition accepts GTK4 zero-width caret with positive height and rounds coordinates', () => {
    const pos = computePickerPosition({
        cursorRect: { x: 601, y: 300, width: 0, height: 17 },
        pickerWidth: 241,
        pickerHeight: 60,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // rawX = 601 - 120.5 = 480.5 -> rounded to 481; aboveY = 300 - 60 - 8 = 232
    assert.deepEqual(pos, { x: 481, y: 232 });
});

test('computePickerPosition moves below cursor near top edge without covering it', () => {
    const cursorRect = { x: 500, y: 40, width: 2, height: 20 };
    const pos = computePickerPosition({
        cursorRect,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // aboveY = 40 - 60 - 8 = -28 < 12 -> belowY = 40 + 20 + 8 = 68
    assert.deepEqual(pos, { x: 381, y: 68 });
    assert.ok(pos.y >= cursorRect.y + cursorRect.height + 8);
});

test('computePickerPosition clamps to left, right and bottom monitor edges', () => {
    const leftEdge = computePickerPosition({
        cursorRect: { x: 10, y: 400, width: 2, height: 20 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    assert.deepEqual(leftEdge, { x: 12, y: 332 });

    const rightEdge = computePickerPosition({
        cursorRect: { x: 1910, y: 400, width: 2, height: 20 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // maxX = 1920 - 240 - 12 = 1668
    assert.deepEqual(rightEdge, { x: 1668, y: 332 });

    const bottomEdge = computePickerPosition({
        cursorRect: { x: 500, y: 1070, width: 2, height: 10 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // aboveY = 1070 - 60 - 8 = 1002 <= maxY (1008)
    assert.deepEqual(bottomEdge, { x: 381, y: 1002 });

    // Even when pushed below near the bottom of a tiny monitor, y clamps inside MONITOR_MARGIN.
    const tinyMonitor = { x: 0, y: 0, width: 400, height: 100 };
    const tinyBottom = computePickerPosition({
        cursorRect: { x: 200, y: 20, width: 2, height: 20 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [tinyMonitor],
        primaryMonitor: tinyMonitor,
    });
    // aboveY = -48 < 12 -> belowY = 48, clamped to maxY = 100 - 60 - 12 = 28
    assert.deepEqual(tinyBottom, { x: 81, y: 28 });
});

test('computePickerPosition selects the correct second monitor including negative offsets', () => {
    const onRight = computePickerPosition({
        cursorRect: { x: 3830, y: 30, width: 2, height: 18 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY, RIGHT_SECOND],
        primaryMonitor: PRIMARY,
    });
    // On RIGHT_SECOND: maxX = 1920 + 1920 - 240 - 12 = 3588; belowY = 30 + 18 + 8 = 56
    assert.deepEqual(onRight, { x: 3588, y: 56 });

    const onLeft = computePickerPosition({
        cursorRect: { x: -1270, y: 400, width: 2, height: 18 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [LEFT_SECOND, PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // On LEFT_SECOND: minX = -1280 + 12 = -1268; aboveY = 400 - 60 - 8 = 332
    assert.deepEqual(onLeft, { x: -1268, y: 332 });

    // Top edge on a vertically offset secondary monitor flips below relative to that monitor's y.
    const onLeftTop = computePickerPosition({
        cursorRect: { x: -640, y: 150, width: 2, height: 18 },
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [LEFT_SECOND, PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // aboveY = 82 < 120 + 12 (132) -> belowY = 150 + 18 + 8 = 176
    assert.deepEqual(onLeftTop, { x: -759, y: 176 });
});

test('computePickerPosition falls back to focused window when cursor rect is unusable', () => {
    // Non-zero 0x0 cursor rect (e.g. Firefox) falls back to the focused window on primary monitor.
    const primaryWindow = { x: 200, y: 150, width: 800, height: 600 };
    const onPrimary = computePickerPosition({
        cursorRect: { x: 320, y: 70, width: 0, height: 0 },
        focusWindowRect: primaryWindow,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY, RIGHT_SECOND],
        primaryMonitor: PRIMARY,
    });
    // rawX = 200 + (800 - 240) / 2 = 480; rawY = 150 + 600 - 60 - 48 = 642
    assert.deepEqual(onPrimary, { x: 480, y: 642 });

    // A missing cursor rect falls back to the focused window on the secondary monitor.
    const secondWindow = { x: 2100, y: 100, width: 900, height: 700 };
    const onSecond = computePickerPosition({
        cursorRect: null,
        focusWindowRect: secondWindow,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY, RIGHT_SECOND],
        primaryMonitor: PRIMARY,
    });
    // rawX = 2100 + (900 - 240) / 2 = 2430; rawY = 100 + 700 - 60 - 48 = 692
    assert.deepEqual(onSecond, { x: 2430, y: 692 });
});

test('computePickerPosition keeps window fallback inside short windows and clamps off-screen windows to monitor', () => {
    const shortWindow = { x: 300, y: 400, width: 500, height: 40 };
    const inShort = computePickerPosition({
        cursorRect: null,
        focusWindowRect: shortWindow,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // preferredY = 400 + 40 - 60 - 48 = 332, clamped to minWindowY = 400
    assert.deepEqual(inShort, { x: 430, y: 400 });

    const offscreenWindow = { x: -100, y: 700, width: 600, height: 500 };
    const clamped = computePickerPosition({
        cursorRect: null,
        focusWindowRect: offscreenWindow,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // centerX = 200, centerY = 950 -> PRIMARY; rawX = 80, preferredY = 1092 -> maxY = 1008
    assert.deepEqual(clamped, { x: 80, y: 1008 });

    const farLeftWindow = { x: 1850, y: 200, width: 400, height: 400 };
    const clampedRight = computePickerPosition({
        cursorRect: null,
        focusWindowRect: farLeftWindow,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [PRIMARY, RIGHT_SECOND],
        primaryMonitor: PRIMARY,
    });
    // centerX = 2050 -> RIGHT_SECOND; rawX = 1930 -> minX = 1932; rawY = 200 + 400 - 60 - 48 = 492
    assert.deepEqual(clampedRight, { x: 1932, y: 492 });
});

test('computePickerPosition falls back to primary monitor bottom centre when there is no window', () => {
    const pos = computePickerPosition({
        cursorRect: null,
        focusWindowRect: null,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [RIGHT_SECOND, PRIMARY],
        primaryMonitor: PRIMARY,
    });
    // rawX = (1920 - 240) / 2 = 840; rawY = 1080 - 60 - 64 = 956
    assert.deepEqual(pos, { x: 840, y: 956 });

    // Falls back to monitors[0] when primaryMonitor is null.
    const firstFallback = computePickerPosition({
        cursorRect: null,
        focusWindowRect: null,
        pickerWidth: PICKER_WIDTH,
        pickerHeight: PICKER_HEIGHT,
        monitors: [LEFT_SECOND, PRIMARY],
        primaryMonitor: null,
    });
    // rawX = -1280 + (1280 - 240) / 2 = -760; rawY = 120 + 720 - 60 - 64 = 716
    assert.deepEqual(firstFallback, { x: -760, y: 716 });
});

test('computePickerPosition returns origin when no monitors exist', () => {
    assert.deepEqual(
        computePickerPosition({
            cursorRect: { x: 100, y: 100, width: 2, height: 16 },
            focusWindowRect: { x: 0, y: 0, width: 800, height: 600 },
            pickerWidth: PICKER_WIDTH,
            pickerHeight: PICKER_HEIGHT,
            monitors: [],
            primaryMonitor: null,
        }),
        { x: 0, y: 0 },
    );

    assert.deepEqual(
        computePickerPosition({
            cursorRect: null,
            focusWindowRect: null,
            pickerWidth: PICKER_WIDTH,
            pickerHeight: PICKER_HEIGHT,
            monitors: [],
            primaryMonitor: null,
        }),
        { x: 0, y: 0 },
    );
});
