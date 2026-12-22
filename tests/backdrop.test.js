import assert from 'node:assert/strict';
import test from 'node:test';
import { collectBackdropActors } from '../src/core/backdrop.js';

function fakeActor({ visible = true, width = 100, height = 100, children = [], name = '' } = {}) {
    return {
        name,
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

    assert.deepEqual(collectBackdropActors(root), [visibleWin]);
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

    assert.deepEqual(collectBackdropActors(root), [nestedVisible, topVisible]);
});

test('collectBackdropActors handles null or undefined sources safely', () => {
    assert.deepEqual(collectBackdropActors(null), []);
    assert.deepEqual(collectBackdropActors(undefined), []);
});
