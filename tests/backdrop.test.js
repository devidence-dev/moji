import assert from 'node:assert/strict';
import test from 'node:test';
import { collectBackdropActors, meanLuminance } from '../src/core/backdrop.js';

// Covers every fake actor that is not placed on purpose.
const AREA = { x: 0, y: 0, width: 50, height: 50 };

function fakeActor({ visible = true, x = 0, y = 0, width = 100, height = 100, children = [], name = '' } = {}) {
    return {
        name,
        x,
        y,
        visible,
        width,
        height,
        get_children: () => children,
    };
}

test('collectBackdropActors returns visible sized actors and skips hidden ones', () => {
    const visibleWin = fakeActor({ name: 'visible', visible: true, width: 800, height: 600 });
    const hiddenWin = fakeActor({ name: 'hidden', visible: false, width: 800, height: 600 });
    const root = fakeActor({ width: 0, height: 0, children: [visibleWin, hiddenWin] });

    assert.deepEqual(collectBackdropActors(root, AREA), [visibleWin]);
});

test('collectBackdropActors recurses into visible 0x0 groups and skips hidden 0x0 groups', () => {
    const nestedVisible = fakeActor({ name: 'nested-visible', visible: true, width: 400, height: 300 });
    const nestedHidden = fakeActor({ name: 'nested-hidden', visible: false, width: 400, height: 300 });
    const visibleGroup = fakeActor({
        name: 'visible-group',
        visible: true,
        width: 0,
        height: 0,
        children: [nestedVisible, nestedHidden],
    });
    const hiddenGroupChild = fakeActor({ name: 'hidden-group-child', visible: true, width: 400, height: 300 });
    const hiddenGroup = fakeActor({
        name: 'hidden-group',
        visible: false,
        width: 0,
        height: 0,
        children: [hiddenGroupChild],
    });
    const topVisible = fakeActor({ name: 'top-visible', visible: true, width: 1280, height: 800 });
    const root = fakeActor({ width: 0, height: 0, children: [visibleGroup, hiddenGroup, topVisible] });

    assert.deepEqual(collectBackdropActors(root, AREA), [nestedVisible, topVisible]);
});

test('collectBackdropActors handles null or undefined sources safely', () => {
    assert.deepEqual(collectBackdropActors(null, AREA), []);
    assert.deepEqual(collectBackdropActors(undefined, AREA), []);
});

test('meanLuminance averages RGB and RGBA pixels and ignores row padding', () => {
    // One white and one black pixel, then 2 padding bytes that must not count.
    const rgb = Uint8Array.from([255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255, 255]);
    assert.ok(Math.abs(meanLuminance(rgb, 2, 2, 8, 3) - 0.5) < 1e-9);
    const rgba = Uint8Array.from([0, 255, 0, 255, 0, 255, 0, 255]);
    assert.ok(Math.abs(meanLuminance(rgba, 2, 1, 8, 4) - 0.7152) < 1e-9);
});

test('collectBackdropActors skips actors that do not touch the area', () => {
    const touching = fakeActor({ name: 'touching', x: 49, y: 49 });
    const right = fakeActor({ name: 'right', x: 50 });
    const above = fakeActor({ name: 'above', y: -100 });
    const root = fakeActor({ width: 0, height: 0, children: [touching, right, above] });

    assert.deepEqual(collectBackdropActors(root, AREA), [touching]);
});
