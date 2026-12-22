import assert from 'node:assert/strict';
import test from 'node:test';
import { CommitQueue } from '../src/core/commitQueue.js';

test('commits immediately when no IBus keys are in flight', () => {
    const queue = new CommitQueue();
    assert.deepEqual(queue.enqueue('a'), ['a']);
    assert.deepEqual(queue.enqueue('é'), ['é']);
});

test('keeps "ba" order when IBus answers slowly for "b"', () => {
    const queue = new CommitQueue();
    const out = [];
    const evB = { key: 'b' };

    queue.noteKeySent(evB);
    out.push(...queue.enqueue('a'));
    assert.deepEqual(out, []);

    // notify_key_event delivers "b" first, then drains queued commits.
    out.push('b');
    out.push(...queue.noteKeyFinished(evB));
    assert.deepEqual(out, ['b', 'a']);

    // Queue is idle again; subsequent commits go through immediately.
    assert.deepEqual(queue.enqueue('c'), ['c']);
});

test('keeps "bam" order with interleaved held and IBus keys', () => {
    const queue = new CommitQueue();
    const out = [];
    const evB = { key: 'b' };
    const evM = { key: 'm' };

    queue.noteKeySent(evB);
    out.push(...queue.enqueue('a'));
    queue.noteKeySent(evM);
    assert.deepEqual(out, []);

    out.push('b');
    out.push(...queue.noteKeyFinished(evB));
    assert.deepEqual(out, ['b', 'a']);

    out.push('m');
    out.push(...queue.noteKeyFinished(evM));
    assert.deepEqual(out, ['b', 'a', 'm']);
});

test('keeps "mab" order when "a" is queued before "m" completes', () => {
    const queue = new CommitQueue();
    const out = [];
    const evM = { key: 'm' };
    const evB = { key: 'b' };

    queue.noteKeySent(evM);
    out.push(...queue.enqueue('a'));
    queue.noteKeySent(evB);

    out.push('m');
    out.push(...queue.noteKeyFinished(evM));
    assert.deepEqual(out, ['m', 'a']);

    out.push('b');
    out.push(...queue.noteKeyFinished(evB));
    assert.deepEqual(out, ['m', 'a', 'b']);
});

test('a key whose IBus answer is lost stops blocking once a later key is answered', () => {
    const queue = new CommitQueue();
    const lost = { key: 'b' };
    const evM = { key: 'm' };

    queue.noteKeySent(lost);
    assert.deepEqual(queue.enqueue('a'), []);
    queue.noteKeySent(evM);

    assert.deepEqual(queue.noteKeyFinished(evM), ['a']);
    assert.deepEqual(queue.enqueue('n'), ['n']);
    assert.deepEqual(queue.noteKeyFinished(lost), []);
});

test('hasKeyInFlight sees a key only until it is answered', () => {
    const queue = new CommitQueue();
    const dead = { key: 'dead_acute' };
    const isDead = (event) => event.key === 'dead_acute';

    queue.noteKeySent({ key: 'b' });
    assert.equal(queue.hasKeyInFlight(isDead), false);
    queue.noteKeySent(dead);
    assert.equal(queue.hasKeyInFlight(isDead), true);
    queue.noteKeyFinished(dead);
    assert.equal(queue.hasKeyInFlight(isDead), false);
});

test('ignores untracked and synthetic passthrough notify_key_event calls', () => {
    const queue = new CommitQueue();
    const evB = { key: 'b' };
    const evPassthrough = { key: 'x' };

    assert.deepEqual(queue.noteKeyFinished(evPassthrough), []);

    queue.noteKeySent(evB);
    assert.deepEqual(queue.enqueue('a'), []);

    // Synthetic notify_key_event(event, false) must not disturb evB tracking.
    assert.deepEqual(queue.noteKeyFinished(evPassthrough), []);
    assert.deepEqual(queue.noteKeyFinished(evB), ['a']);
});

test('clear() drops queued commits and ignores subsequent late IBus replies', () => {
    const queue = new CommitQueue();
    const evB = { key: 'b' };

    queue.noteKeySent(evB);
    assert.deepEqual(queue.enqueue('a'), []);

    queue.clear();
    assert.deepEqual(queue.noteKeyFinished(evB), []);
    assert.deepEqual(queue.enqueue('z'), ['z']);
});

test('flushAll() drains queued commits in FIFO order and resets tracking', () => {
    const queue = new CommitQueue();
    const ev1 = { key: '1' };
    const ev2 = { key: '2' };

    queue.noteKeySent(ev1);
    assert.deepEqual(queue.enqueue('a'), []);
    queue.noteKeySent(ev2);
    assert.deepEqual(queue.enqueue('e'), []);

    assert.deepEqual(queue.flushAll(), ['a', 'e']);
    assert.deepEqual(queue.flushAll(), []);
    assert.deepEqual(queue.noteKeyFinished(ev1), []);
    assert.deepEqual(queue.noteKeyFinished(ev2), []);
    assert.deepEqual(queue.enqueue('o'), ['o']);
});
