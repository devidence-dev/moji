import { getVariants as defaultGetVariants } from './characters.js';

export const DEFAULT_HOLD_DELAY_MS = 500;
export const MIN_HOLD_DELAY_MS = 200;
export const MAX_HOLD_DELAY_MS = 1000;

/**
 * Normalizes a hold-delay setting value (in milliseconds) to an integer within
 * [MIN_HOLD_DELAY_MS, MAX_HOLD_DELAY_MS], falling back to DEFAULT_HOLD_DELAY_MS.
 *
 * @param {number | null | undefined} delayMs
 * @returns {number}
 */
export function resolveHoldDelayMs(delayMs) {
    if (typeof delayMs !== 'number' || !Number.isFinite(delayMs)) {
        return DEFAULT_HOLD_DELAY_MS;
    }
    return Math.min(MAX_HOLD_DELAY_MS, Math.max(MIN_HOLD_DELAY_MS, Math.round(delayMs)));
}

export const SESSION_STATE = Object.freeze({
    IDLE: 'idle',
    PENDING: 'pending',
    OPEN: 'open',
});

const PASS_THROUGH = Object.freeze({ consume: false, actions: Object.freeze([]) });
const CONSUME_ONLY = Object.freeze({ consume: true, actions: Object.freeze([]) });
const NO_ACTIONS = Object.freeze({ actions: Object.freeze([]) });

/**
 * Parses a picker digit (1-9 from translated physical/keypad input, or fallback ASCII '1'-'9')
 * into a 0-based variant index within bounds.
 *
 * @param {{ pickerDigit?: number | null, character?: string | null }} event
 * @param {number} variantCount
 * @returns {number | null}
 */
function parseVariantDigit(event, variantCount) {
    if (event.pickerDigit !== undefined) {
        if (typeof event.pickerDigit !== 'number' || !Number.isInteger(event.pickerDigit)) return null;
        if (event.pickerDigit < 1 || event.pickerDigit > 9) return null;
        const index = event.pickerDigit - 1;
        return index < variantCount ? index : null;
    }

    const { character } = event;
    if (typeof character !== 'string' || character.length !== 1) return null;
    const code = character.codePointAt(0);
    if (code < 49 || code > 57) return null;
    const index = code - 49;
    return index < variantCount ? index : null;
}

/**
 * Pure press-and-hold accent selection state machine.
 * Keeps only the active key session in memory and emits declarative actions.
 */
export class HoldSession {
    _pending = null;
    _open = null;

    /**
     * @param {{
     *   holdDelayMs?: number,
     *   getVariants?: (char: string | null | undefined) => readonly string[] | null,
     * }} [options]
     */
    constructor({ holdDelayMs = DEFAULT_HOLD_DELAY_MS, getVariants = defaultGetVariants } = {}) {
        this._holdDelayMs = resolveHoldDelayMs(holdDelayMs);
        this._getVariants = getVariants;
        this._consumedKeys = new Set();
    }

    /**
     * Updates the hold delay (in milliseconds) used for subsequent key holds.
     *
     * @param {number | null | undefined} delayMs
     */
    setHoldDelayMs(delayMs) {
        this._holdDelayMs = resolveHoldDelayMs(delayMs);
    }

    /**
     * @returns {'idle' | 'pending' | 'open'}
     */
    get state() {
        if (this._open) return SESSION_STATE.OPEN;
        if (this._pending) return SESSION_STATE.PENDING;
        return SESSION_STATE.IDLE;
    }

    /**
     * @returns {number | null}
     */
    get selectedIndex() {
        return this._open ? this._open.selectedIndex : null;
    }

    /**
     * Processes a plain translated key event.
     *
     * @param {{
     *   type: 'press' | 'release',
     *   keyId: number | string,
     *   character?: string | null,
     *   pickerDigit?: number | null,
     *   specialKey?: 'Escape' | 'Left' | 'Right' | 'Enter' | 'Space' | null,
     *   isModifier?: boolean,
     *   isRepeat?: boolean,
     *   modifiersEligible?: boolean,
     * }} event
     * @returns {{ consume: boolean, actions: readonly object[] }}
     */
    handleKeyEvent(event) {
        if (!event || (event.type !== 'press' && event.type !== 'release')) return PASS_THROUGH;
        if (event.isModifier) return PASS_THROUGH;
        if (event.type === 'release') return this._handleKeyRelease(event);
        return this._handleKeyPress(event);
    }

    /**
     * Processes expiration of the hold delay timer.
     *
     * @returns {{ actions: readonly object[] }}
     */
    handleTimeout() {
        if (!this._pending) return NO_ACTIONS;
        const { keyId, baseChar, variants } = this._pending;
        this._pending = null;
        this._open = {
            triggerKeyId: keyId,
            triggerKeyHeld: true,
            baseChar,
            variants,
            selectedIndex: 0,
        };
        return {
            actions: [{ type: 'show', base: baseChar, variants, selectedIndex: 0 }],
        };
    }

    /**
     * Discards the current session and clears consumed keys when the focused text field loses focus.
     *
     * @returns {{ actions: readonly object[] }}
     */
    handleFocusOut() {
        this._consumedKeys.clear();
        return this._discardSession();
    }

    /**
     * Handles an application-initiated input-method reset: closes an open picker without
     * inserting text, leaves a pending hold intact so quick taps still commit cleanly, and
     * keeps consumed keys so trailing releases are not leaked to the client.
     *
     * @returns {{ actions: readonly object[] }}
     */
    handleReset() {
        if (!this._open) return NO_ACTIONS;
        this._open = null;
        return { actions: [{ type: 'hide' }] };
    }

    /**
     * Discards any pending or open session (e.g. on layout change or ineligible context, and on
     * extension disable via AccentController.destroy()), keeping consumed keys so their trailing
     * releases are not leaked to the client. A pending key was consumed on press, so its plain
     * character is committed here rather than lost; an open picker is hidden without committing.
     *
     * @returns {{ actions: readonly object[] }}
     */
    handleDiscard() {
        return this._discardSession({ commitPending: true });
    }

    _handleKeyRelease(event) {
        if (this._pending && event.keyId === this._pending.keyId) {
            const text = this._pending.baseChar;
            this._pending = null;
            this._consumedKeys.delete(event.keyId);
            return {
                consume: true,
                actions: [{ type: 'cancelTimer' }, { type: 'commit', text }],
            };
        }

        if (this._open && event.keyId === this._open.triggerKeyId) {
            this._open.triggerKeyHeld = false;
            this._consumedKeys.delete(event.keyId);
            return CONSUME_ONLY;
        }

        if (this._consumedKeys.delete(event.keyId)) return CONSUME_ONLY;
        return PASS_THROUGH;
    }

    _handleKeyPress(event) {
        if (this._open) return this._handlePressWhileOpen(event);
        if (this._pending) return this._handlePressWhilePending(event);
        return this._handlePressWhileIdle(event);
    }

    _handlePressWhileIdle(event) {
        if (event.isRepeat) {
            return this._consumedKeys.has(event.keyId) ? CONSUME_ONLY : PASS_THROUGH;
        }
        this._consumedKeys.delete(event.keyId);
        if (event.modifiersEligible === false) return PASS_THROUGH;

        const variants = this._getVariants(event.character);
        if (!variants) return PASS_THROUGH;

        this._pending = {
            keyId: event.keyId,
            baseChar: event.character,
            variants,
        };
        this._consumedKeys.add(event.keyId);
        return {
            consume: true,
            actions: [{ type: 'armTimer', delayMs: this._holdDelayMs }],
        };
    }

    _handlePressWhilePending(event) {
        if (event.keyId === this._pending.keyId) return CONSUME_ONLY;
        if (event.isRepeat && this._consumedKeys.has(event.keyId)) return CONSUME_ONLY;

        const baseChar = this._pending.baseChar;
        this._pending = null;
        const next = this._handlePressWhileIdle(event);
        return {
            consume: next.consume,
            actions: [{ type: 'cancelTimer' }, { type: 'commit', text: baseChar }, ...next.actions],
        };
    }

    _handlePressWhileOpen(event) {
        if (this._open.triggerKeyHeld && event.keyId === this._open.triggerKeyId) return CONSUME_ONLY;

        if (event.modifiersEligible !== false) {
            const pickerResult = this._handlePickerControl(event);
            if (pickerResult !== null) return pickerResult;
        }

        if (event.isRepeat && this._consumedKeys.has(event.keyId)) return CONSUME_ONLY;

        const baseChar = this._open.baseChar;
        this._open = null;
        const next = this._handlePressWhileIdle(event);
        return {
            consume: next.consume,
            actions: [{ type: 'commit', text: baseChar }, { type: 'hide' }, ...next.actions],
        };
    }

    _handlePickerControl(event) {
        if (event.specialKey === 'Escape') {
            return this._confirmOpen(this._open.baseChar, event.keyId);
        }
        if (event.specialKey === 'Left' || event.specialKey === 'Right') {
            return this._moveSelection(event.specialKey === 'Right' ? 1 : -1, event.keyId);
        }
        if (event.specialKey === 'Enter' || event.specialKey === 'Space' || event.character === ' ') {
            return this._confirmOpen(this._open.variants[this._open.selectedIndex], event.keyId);
        }
        const digitIndex = parseVariantDigit(event, this._open.variants.length);
        if (digitIndex !== null) {
            return this._confirmOpen(this._open.variants[digitIndex], event.keyId);
        }
        return null;
    }

    _confirmOpen(text, keyId) {
        this._open = null;
        this._consumedKeys.add(keyId);
        return {
            consume: true,
            actions: [{ type: 'commit', text }, { type: 'hide' }],
        };
    }

    _moveSelection(delta, keyId) {
        const count = this._open.variants.length;
        const prevIndex = this._open.selectedIndex;
        const nextIndex = (prevIndex + delta + count) % count;
        this._open.selectedIndex = nextIndex;
        this._consumedKeys.add(keyId);
        const actions = nextIndex !== prevIndex ? [{ type: 'move', selectedIndex: nextIndex }] : [];
        return { consume: true, actions };
    }

    _discardSession({ commitPending = false } = {}) {
        const actions = [];
        if (this._pending) {
            const baseChar = this._pending.baseChar;
            this._pending = null;
            actions.push({ type: 'cancelTimer' });
            if (commitPending) actions.push({ type: 'commit', text: baseChar });
        } else if (this._open) {
            this._open = null;
            actions.push({ type: 'hide' });
        }
        return { actions };
    }
}
