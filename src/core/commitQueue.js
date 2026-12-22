/**
 * Orders Moji commits behind in-flight asynchronous IBus key events.
 *
 * When GNOME Shell dispatches a key event to IBus via process_key_event_async,
 * calling Main.inputMethod.commit() immediately would overtake that key and
 * swap characters (e.g. "ba" -> "ab"). This queue holds commits until every
 * earlier in-flight key event has reported back through notify_key_event.
 */
export class CommitQueue {
    _inFlight = new Map();
    _queue = [];
    _seq = 0;

    /**
     * Records a key event dispatched asynchronously to IBus.
     *
     * @param {object} event
     */
    noteKeySent(event) {
        this._inFlight.set(event, ++this._seq);
    }

    /**
     * Whether any key still waiting for its IBus answer matches.
     *
     * @param {(event: object) => boolean} matches
     * @returns {boolean}
     */
    hasKeyInFlight(matches) {
        return [...this._inFlight.keys()].some(matches);
    }

    /**
     * Enqueues text to commit after all currently in-flight IBus keys complete.
     * Returns `[text]` immediately when no keys are in flight, otherwise `[]`.
     *
     * @param {string} text
     * @returns {string[]}
     */
    enqueue(text) {
        if (this._inFlight.size === 0) return [text];
        this._queue.push({ text, after: this._seq });
        return [];
    }

    /**
     * Marks an IBus key event, and any older one still waiting, as finished and returns the queued texts now ready.
     * Untracked events (such as synchronous passthrough notifications or stray replies
     * after a reset/clear) are safely ignored.
     *
     * @param {object} event
     * @returns {string[]}
     */
    noteKeyFinished(event) {
        if (!this._inFlight.has(event)) return [];
        // IBus answers in order, so an earlier key still waiting lost its answer.
        for (const sent of this._inFlight.keys()) {
            this._inFlight.delete(sent);
            if (sent === event) break;
        }

        const oldestPending = this._inFlight.size > 0 ? this._inFlight.values().next().value : Infinity;
        if (this._inFlight.size === 0) this._seq = 0;

        const ready = [];
        while (this._queue.length > 0 && this._queue[0].after < oldestPending) {
            ready.push(this._queue.shift().text);
        }
        return ready;
    }

    /**
     * Drops all in-flight tracking and queued commits (e.g. on focus loss).
     */
    clear() {
        this._inFlight.clear();
        this._queue = [];
        this._seq = 0;
    }

    /**
     * Clears in-flight tracking and drains all queued commits in FIFO order
     * (e.g. on IBus disconnect or hook destroy while still focused).
     *
     * @returns {string[]}
     */
    flushAll() {
        this._inFlight.clear();
        this._seq = 0;
        const ready = this._queue.map((item) => item.text);
        this._queue = [];
        return ready;
    }
}
