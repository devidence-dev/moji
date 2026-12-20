/**
 * Coordinates InputMethodHook, HoldSession, the accent picker, and a single timeout.
 * All platform dependencies are injected so Node tests can verify ordering, timers, and cleanup.
 */
export class AccentController {
    /**
     * @param {{
     *   createInputHook: (handlers: {
     *     onKeyEvent: (event: object) => boolean,
     *     onFocusOut: () => void,
     *     onReset: () => void,
     *   }) => {
     *     enable: () => void,
     *     commit: (text: string) => void,
     *     getCursorRect: () => { x: number, y: number, width: number, height: number } | null,
     *     destroy: () => void,
     *   },
     *   session: {
     *     handleKeyEvent: (event: object) => { consume: boolean, actions: readonly object[] },
     *     handleTimeout: () => { actions: readonly object[] },
     *     handleFocusOut: () => { actions: readonly object[] },
     *     handleReset: () => { actions: readonly object[] },
     *   },
     *   picker: {
     *     show: (variants: readonly string[], selectedIndex: number, cursorRect: object | null) => void,
     *     move: (selectedIndex: number) => void,
     *     hide: () => void,
     *     destroy: () => void,
     *   },
     *   timer: {
     *     add: (delayMs: number, callback: () => void) => number,
     *     remove: (id: number) => void,
     *   },
     * }} dependencies
     */
    constructor({ createInputHook, session, picker, timer }) {
        this._session = session;
        this._picker = picker;
        this._timer = timer;
        this._timerId = 0;
        this._timerToken = 0;
        this._resetGeneration = 0;
        this._enabled = false;
        this._destroyed = false;

        this._inputHook = createInputHook({
            onKeyEvent: (event) => this._onKeyEvent(event),
            onFocusOut: () => this._onFocusOut(),
            onReset: () => this._onReset(),
        });
    }

    /**
     * Activates input-method interception.
     */
    enable() {
        if (this._enabled || this._destroyed) return;
        this._enabled = true;
        try {
            this._inputHook.enable();
        } catch (error) {
            this._enabled = false;
            this._cancelTimer();
            this._picker.hide();
            throw error;
        }
    }

    /**
     * Cancels any active timer, clears session state, and tears down the hook and picker.
     */
    destroy() {
        if (this._destroyed) return;
        this._destroyed = true;
        this._enabled = false;
        this._resetGeneration += 1;
        this._cancelTimer();
        this._session.handleReset();
        this._inputHook.destroy();
        this._picker.destroy();
    }

    _onKeyEvent(event) {
        if (!this._enabled || this._destroyed) return false;
        const { consume, actions } = this._session.handleKeyEvent(event);
        this._runActions(actions);
        return consume;
    }

    _onFocusOut() {
        if (!this._enabled || this._destroyed) return;
        this._resetGeneration += 1;
        const { actions } = this._session.handleFocusOut();
        this._runActions(actions);
    }

    _onReset() {
        if (!this._enabled || this._destroyed) return;
        this._resetGeneration += 1;
        const { actions } = this._session.handleReset();
        this._runActions(actions);
    }

    _runActions(actions) {
        const generation = this._resetGeneration;
        for (const action of actions) {
            if (this._destroyed) return;
            this._runAction(action, generation);
        }
    }

    _runAction(action, generation) {
        switch (action.type) {
            case 'armTimer':
                if (this._resetGeneration !== generation) return;
                this._armTimer(action.delayMs);
                return;
            case 'cancelTimer':
                this._cancelTimer();
                return;
            case 'commit':
                this._inputHook.commit(action.text);
                return;
            case 'show':
                this._picker.show(action.variants, action.selectedIndex, this._inputHook.getCursorRect());
                return;
            case 'move':
                this._picker.move(action.selectedIndex);
                return;
            case 'hide':
                this._picker.hide();
                return;
            default:
                return;
        }
    }

    _armTimer(delayMs) {
        this._cancelTimer();
        const token = ++this._timerToken;
        this._timerId = this._timer.add(delayMs, () => {
            if (this._destroyed || !this._enabled || token !== this._timerToken) return;
            this._timerId = 0;
            const { actions } = this._session.handleTimeout();
            this._runActions(actions);
        });
    }

    _cancelTimer() {
        this._timerToken += 1;
        if (this._timerId === 0) return;
        const id = this._timerId;
        this._timerId = 0;
        this._timer.remove(id);
    }
}
