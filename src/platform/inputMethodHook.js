import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { InputMethod } from 'resource:///org/gnome/shell/misc/inputMethod.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { getInputSourceManager } from 'resource:///org/gnome/shell/ui/status/keyboard.js';
import { CommitQueue } from '../core/commitQueue.js';
import { isEligibleContext } from '../core/eligibility.js';
import {
    buildEligibilityContext,
    createAllowedModifierMask,
    createPurposeMap,
    normalizeCursorRect,
} from '../core/inputContext.js';
import { buildKeyEvent } from '../core/keyEvent.js';

// Mutter has no Clutter.InputContentPurpose.PIN member (it maps the Wayland PIN purpose to NORMAL).
const CONTENT_PURPOSE_NAMES = createPurposeMap([
    [Clutter.InputContentPurpose.NORMAL, 'normal'],
    [Clutter.InputContentPurpose.ALPHA, 'alpha'],
    [Clutter.InputContentPurpose.DIGITS, 'digits'],
    [Clutter.InputContentPurpose.NUMBER, 'number'],
    [Clutter.InputContentPurpose.PHONE, 'phone'],
    [Clutter.InputContentPurpose.URL, 'url'],
    [Clutter.InputContentPurpose.EMAIL, 'email'],
    [Clutter.InputContentPurpose.NAME, 'name'],
    [Clutter.InputContentPurpose.PASSWORD, 'password'],
    [Clutter.InputContentPurpose.DATE, 'date'],
    [Clutter.InputContentPurpose.TIME, 'time'],
    [Clutter.InputContentPurpose.DATETIME, 'datetime'],
]);

const CONTENT_HINT_FLAGS = Object.freeze({
    hiddenText: Clutter.InputContentHintFlags.HIDDEN_TEXT,
    sensitiveData: Clutter.InputContentHintFlags.SENSITIVE_DATA,
});

const CONTEXT_MAPPINGS = Object.freeze({
    purposeMap: CONTENT_PURPOSE_NAMES,
    hintFlags: CONTENT_HINT_FLAGS,
});

const ALLOWED_MODIFIER_MASK = createAllowedModifierMask(
    [
        Clutter.ModifierType.SHIFT_MASK,
        Clutter.ModifierType.LOCK_MASK,
        Clutter.ModifierType.MOD2_MASK,
        Clutter.ModifierType.MOD5_MASK,
    ],
    [
        Clutter.ModifierType.BUTTON1_MASK,
        Clutter.ModifierType.BUTTON2_MASK,
        Clutter.ModifierType.BUTTON3_MASK,
        Clutter.ModifierType.BUTTON4_MASK,
        Clutter.ModifierType.BUTTON5_MASK,
        Clutter.ModifierType.RELEASE_MASK,
    ],
);

const SPECIAL_KEY_NAMES = new Map([
    [Clutter.KEY_Escape, 'Escape'],
    [Clutter.KEY_Left, 'Left'],
    [Clutter.KEY_KP_Left, 'Left'],
    [Clutter.KEY_Right, 'Right'],
    [Clutter.KEY_KP_Right, 'Right'],
    [Clutter.KEY_Return, 'Enter'],
    [Clutter.KEY_KP_Enter, 'Enter'],
    [Clutter.KEY_space, 'Space'],
    [Clutter.KEY_KP_Space, 'Space'],
]);

const MODIFIER_KEY_SYMBOLS = new Set([
    Clutter.KEY_Shift_L,
    Clutter.KEY_Shift_R,
    Clutter.KEY_Control_L,
    Clutter.KEY_Control_R,
    Clutter.KEY_Alt_L,
    Clutter.KEY_Alt_R,
    Clutter.KEY_Super_L,
    Clutter.KEY_Super_R,
    Clutter.KEY_Meta_L,
    Clutter.KEY_Meta_R,
    Clutter.KEY_Hyper_L,
    Clutter.KEY_Hyper_R,
    Clutter.KEY_Caps_Lock,
    Clutter.KEY_Shift_Lock,
    Clutter.KEY_Num_Lock,
    Clutter.KEY_ISO_Level3_Shift,
    Clutter.KEY_ISO_Level5_Shift,
    Clutter.KEY_Mode_switch,
]);

function mapEventType(eventType) {
    if (eventType === Clutter.EventType.KEY_PRESS) return 'press';
    if (eventType === Clutter.EventType.KEY_RELEASE) return 'release';
    return null;
}

function translateKeyEvent(event) {
    if (!event) return null;

    const type = mapEventType(event.type());
    if (!type) return null;

    const keySymbol = event.get_key_symbol();
    return buildKeyEvent({
        type,
        keyId: event.get_key_code(),
        unicode: Clutter.keysym_to_unicode(keySymbol),
        keySymbol,
        flagsRepeated: (event.get_flags() & Clutter.EventFlags.FLAG_REPEATED) !== 0,
        state: event.get_state(),
        specialKeys: SPECIAL_KEY_NAMES,
        modifierKeySymbols: MODIFIER_KEY_SYMBOLS,
        allowedModifierMask: ALLOWED_MODIFIER_MASK,
    });
}

// Below the idle (default priority + 1) where Mutter ends each batch of text for the client.
const COMMIT_PRIORITY = GLib.PRIORITY_DEFAULT + 2;

// Dead keys (XKB keysyms 0xfe50 to 0xfe93) and Compose: IBus shows their preedit only once it answers.
function startsComposition(event) {
    const keySymbol = event.get_key_symbol();
    return (keySymbol >= 0xfe50 && keySymbol <= 0xfe93) || keySymbol === Clutter.KEY_Multi_key;
}

function createFilterKeyOverride(hook) {
    return (originalMethod) =>
        function (event) {
            if (this !== Main.inputMethod) return originalMethod.call(this, event);
            if (hook._onFilterKeyEvent(event)) {
                // Returning true without notify_key_event drops the key event.
                return true;
            }
            hook._sendReadyText();
            const handled = originalMethod.call(this, event);
            if (handled) {
                hook._onIbusKeySent(event);
                return true;
            }
            if (!this._context) hook._onIbusDisconnected();
            // Re-enter notify_key_event so the unhandled key joins the same queue behind Moji commits.
            this.notify_key_event(event, false);
            return true;
        };
}

function createNotifyKeyOverride(hook) {
    return (originalMethod) =>
        function (event, handled) {
            if (this === Main.inputMethod) hook._sendReadyText();
            try {
                return originalMethod.call(this, event, handled);
            } finally {
                if (this === Main.inputMethod) hook._onNotifyKeyEvent(event);
            }
        };
}

function createFocusOutOverride(hook) {
    return (originalMethod) =>
        function () {
            try {
                return originalMethod.call(this);
            } finally {
                if (this === Main.inputMethod) hook._onFocusOut();
            }
        };
}

function createResetOverride(hook) {
    return (originalMethod) =>
        function () {
            if (this === Main.inputMethod) hook._onReset();
            return originalMethod.call(this);
        };
}

function createCursorLocationOverride(hook) {
    return (originalMethod) =>
        function (rect) {
            if (this === Main.inputMethod) hook._onCursorLocation(rect);
            return originalMethod.call(this, rect);
        };
}

/**
 * Thin GNOME Shell InputMethod adapter.
 * Overrides InputMethod prototype vfuncs via InjectionManager, reads live Clutter content
 * purpose/hints and focus from Main.inputMethod, enforces context eligibility, commits text,
 * tracks the latest cursor rectangle, and restores everything on destroy().
 */
export class InputMethodHook {
    _injectionManager = null;
    _inputMethod = null;
    _purposeNotifyId = 0;
    _hintsNotifyId = 0;
    _ibus = null;
    _ibusDisconnectedId = 0;
    _inputSourceManager = null;
    _sourceChangedId = 0;
    _cursorRect = null;
    _contextWasEligible = false;
    _enabled = false;
    _commitQueue = new CommitQueue();
    _readyText = '';
    _readyTextId = 0;

    /**
     * @param {{
     *   onKeyEvent?: (event: object) => boolean,
     *   onFocusOut?: () => void,
     *   onReset?: () => void,
     *   onDiscard?: () => void,
     * }} [handlers]
     */
    constructor(handlers = {}) {
        this._handlers = handlers;
    }

    enable() {
        if (this._enabled) return;

        this._injectionManager = new InjectionManager();
        this._cursorRect = null;
        this._contextWasEligible = false;

        try {
            this._installOverrides();
            this._connectInputMethodSignals();
            this._connectInputSourceManager();
            this._enabled = true;
        } catch (error) {
            this._cleanup();
            throw error;
        }
    }

    /**
     * Commits Unicode text to the focused input-method client.
     *
     * @param {string} text
     */
    commit(text) {
        if (!this._enabled || typeof text !== 'string' || text.length === 0) return;
        // Main.inputMethod.commit(text) inserts Unicode directly in plain xkb mode.
        this._commitTexts(this._commitQueue.enqueue(text));
    }

    /**
     * Returns a copy of the latest reported cursor rectangle, or null if unavailable.
     *
     * @returns {{ x: number, y: number, width: number, height: number } | null}
     */
    getCursorRect() {
        return this._cursorRect ? { ...this._cursorRect } : null;
    }

    destroy() {
        if (!this._enabled) return;
        this._enabled = false;
        if (this._inputMethod?.currentFocus) {
            this._flushQueuedCommits();
            this._sendReadyText();
        }
        this._cleanup();
    }

    _cleanup() {
        if (this._inputSourceManager && this._sourceChangedId) {
            this._inputSourceManager.disconnect(this._sourceChangedId);
        }
        this._sourceChangedId = 0;
        this._inputSourceManager = null;

        if (this._ibus && this._ibusDisconnectedId) {
            this._ibus.disconnect(this._ibusDisconnectedId);
        }
        this._ibusDisconnectedId = 0;
        this._ibus = null;

        if (this._inputMethod) {
            if (this._purposeNotifyId) this._inputMethod.disconnect(this._purposeNotifyId);
            if (this._hintsNotifyId) this._inputMethod.disconnect(this._hintsNotifyId);
        }
        this._purposeNotifyId = 0;
        this._hintsNotifyId = 0;
        this._inputMethod = null;

        if (this._injectionManager) {
            this._injectionManager.clear();
            this._injectionManager = null;
        }

        this._dropCommits();
        this._cursorRect = null;
        this._contextWasEligible = false;
    }

    _installOverrides() {
        this._injectionManager.overrideMethod(
            InputMethod.prototype,
            'vfunc_filter_key_event',
            createFilterKeyOverride(this),
        );
        this._injectionManager.overrideMethod(InputMethod.prototype, 'notify_key_event', createNotifyKeyOverride(this));
        this._injectionManager.overrideMethod(InputMethod.prototype, 'vfunc_focus_out', createFocusOutOverride(this));
        this._injectionManager.overrideMethod(InputMethod.prototype, 'vfunc_reset', createResetOverride(this));
        this._injectionManager.overrideMethod(
            InputMethod.prototype,
            'vfunc_set_cursor_location',
            createCursorLocationOverride(this),
        );
    }

    _connectInputMethodSignals() {
        this._inputMethod = Main.inputMethod;
        this._purposeNotifyId = this._inputMethod.connect('notify::content-purpose', () => {
            this._resetIfIneligible();
        });
        this._hintsNotifyId = this._inputMethod.connect('notify::content-hints', () => {
            this._resetIfIneligible();
        });
        this._ibus = this._inputMethod._ibus ?? null;
        if (this._ibus) {
            this._ibusDisconnectedId = this._ibus.connect('disconnected', () => {
                this._onIbusDisconnected();
            });
        }
    }

    _connectInputSourceManager() {
        this._inputSourceManager = getInputSourceManager();
        this._sourceChangedId = this._inputSourceManager.connect('current-source-changed', () => {
            this._onDiscard();
        });
    }

    _onFocusOut() {
        this._dropCommits();
        this._cursorRect = null;
        this._contextWasEligible = false;
        this._handlers.onFocusOut?.();
    }

    _onIbusKeySent(event) {
        this._commitQueue.noteKeySent(event);
    }

    _onNotifyKeyEvent(event) {
        this._commitTexts(this._commitQueue.noteKeyFinished(event));
    }

    _flushQueuedCommits() {
        this._commitTexts(this._commitQueue.flushAll());
    }

    // Of several commits in one batch a Wayland client keeps only the last, so when the Shell stutters and
    // handles many keys at once, their texts are joined and sent together, or before the next key passed on.
    _commitTexts(texts) {
        this._readyText += texts.join('');
        if (!this._readyText || this._readyTextId) return;
        this._readyTextId = GLib.idle_add(COMMIT_PRIORITY, () => {
            this._readyTextId = 0;
            this._sendReadyText();
            return GLib.SOURCE_REMOVE;
        });
    }

    _sendReadyText() {
        const text = this._readyText;
        this._dropReadyText();
        if (text) Main.inputMethod.commit(text);
    }

    _dropReadyText() {
        if (this._readyTextId) GLib.source_remove(this._readyTextId);
        this._readyTextId = 0;
        this._readyText = '';
    }

    _dropCommits() {
        this._commitQueue.clear();
        this._dropReadyText();
    }

    _onIbusDisconnected() {
        if (this._enabled && Main.inputMethod?.currentFocus) {
            this._flushQueuedCommits();
        } else {
            this._dropCommits();
        }
    }

    _onReset() {
        this._handlers.onReset?.();
    }

    _onDiscard() {
        this._contextWasEligible = false;
        this._handlers.onDiscard?.();
    }

    _onCursorLocation(rect) {
        this._cursorRect = normalizeCursorRect(rect);
    }

    _resetIfIneligible() {
        if (this._contextWasEligible && !this._isEligible()) this._onDiscard();
    }

    _onFilterKeyEvent(event) {
        try {
            if (!this._isEligible()) {
                if (this._contextWasEligible) this._onDiscard();
                return false;
            }
            this._contextWasEligible = true;

            const translated = translateKeyEvent(event);
            if (!translated) return false;

            return Boolean(this._handlers.onKeyEvent?.(translated));
        } catch (error) {
            // Fail open: returning false lets the key pass through instead of being swallowed.
            console.error('Moji: key event handling failed', error);
            return false;
        }
    }

    _isEligible() {
        if (!Main.inputMethod) return false;
        const currentSource = this._inputSourceManager.currentSource;
        const context = buildEligibilityContext(
            {
                hasFocus: Boolean(Main.inputMethod.currentFocus),
                sessionLocked: Main.sessionMode.isLocked,
                // Dead keys and Compose: while an IBus preedit is showing or on its way, the composing keys belong to IBus.
                composing: Main.inputMethod.hasPreedit() || this._commitQueue.hasKeyInFlight(startsComposition),
                inputSourceType: currentSource ? currentSource.type : null,
                rawPurpose: Main.inputMethod.content_purpose,
                rawHints: Main.inputMethod.content_hints,
            },
            CONTEXT_MAPPINGS,
        );
        return isEligibleContext(context);
    }
}
