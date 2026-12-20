import Clutter from 'gi://Clutter';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { InputMethod } from 'resource:///org/gnome/shell/misc/inputMethod.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { getInputSourceManager } from 'resource:///org/gnome/shell/ui/status/keyboard.js';
import { isEligibleContext, isEligibleModifiers } from '../core/eligibility.js';
import {
    buildEligibilityContext,
    createPurposeMap,
    mapModifiers,
    mapPickerDigit,
    normalizeCursorRect,
} from '../core/inputContext.js';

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
    [Clutter.InputContentPurpose.TERMINAL, 'terminal'],
]);

const CONTENT_HINT_FLAGS = Object.freeze({
    hiddenText: Clutter.InputContentHintFlags.HIDDEN_TEXT,
    sensitiveData: Clutter.InputContentHintFlags.SENSITIVE_DATA,
});

const CONTEXT_MAPPINGS = Object.freeze({
    purposeMap: CONTENT_PURPOSE_NAMES,
    hintFlags: CONTENT_HINT_FLAGS,
});

const MODIFIER_MASKS = Object.freeze({
    shift: Clutter.ModifierType.SHIFT_MASK,
    capsLock: Clutter.ModifierType.LOCK_MASK,
    numLock: Clutter.ModifierType.MOD2_MASK,
    altGr: Clutter.ModifierType.MOD5_MASK,
    ctrl: Clutter.ModifierType.CONTROL_MASK,
    alt: Clutter.ModifierType.MOD1_MASK,
    super: Clutter.ModifierType.SUPER_MASK,
    mod4: Clutter.ModifierType.MOD4_MASK,
    meta: Clutter.ModifierType.META_MASK,
    hyper: Clutter.ModifierType.HYPER_MASK,
    mod3: Clutter.ModifierType.MOD3_MASK,
    ignored: Object.freeze([
        Clutter.ModifierType.BUTTON1_MASK,
        Clutter.ModifierType.BUTTON2_MASK,
        Clutter.ModifierType.BUTTON3_MASK,
        Clutter.ModifierType.BUTTON4_MASK,
        Clutter.ModifierType.BUTTON5_MASK,
        Clutter.ModifierType.RELEASE_MASK,
    ]),
});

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

    const keyId = event.get_key_code();
    const keySymbol = event.get_key_symbol();

    const unicode = Clutter.keysym_to_unicode(keySymbol);
    const character = unicode > 0 ? String.fromCodePoint(unicode) : null;

    const isRepeat = (event.get_flags() & Clutter.EventFlags.FLAG_REPEATED) !== 0;

    return {
        type,
        keyId,
        character,
        pickerDigit: mapPickerDigit(keyId, character),
        specialKey: SPECIAL_KEY_NAMES.get(keySymbol) ?? null,
        isModifier: MODIFIER_KEY_SYMBOLS.has(keySymbol),
        isRepeat,
        modifiersEligible: isEligibleModifiers(mapModifiers(event.get_state(), MODIFIER_MASKS)),
    };
}

function createFilterKeyOverride(hook) {
    return (originalMethod) =>
        function (event) {
            if (this === Main.inputMethod && hook._onFilterKeyEvent(event)) {
                // Unverified at runtime: returning true without notify_key_event drops the key event.
                return true;
            }
            return originalMethod.call(this, event);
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
    _inputSourceManager = null;
    _sourceChangedId = 0;
    _cursorRect = null;
    _contextWasEligible = false;
    _enabled = false;

    /**
     * @param {{
     *   onKeyEvent?: (event: object) => boolean,
     *   onFocusOut?: () => void,
     *   onReset?: () => void,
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
        // Unverified at runtime: Main.inputMethod.commit(text) inserts Unicode directly in plain xkb mode.
        Main.inputMethod.commit(text);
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
        this._cleanup();
    }

    _cleanup() {
        if (this._inputSourceManager && this._sourceChangedId) {
            this._inputSourceManager.disconnect(this._sourceChangedId);
        }
        this._sourceChangedId = 0;
        this._inputSourceManager = null;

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

        this._cursorRect = null;
        this._contextWasEligible = false;
    }

    _installOverrides() {
        // Unverified at runtime: InjectionManager vfunc overrides on Main.inputMethod in a running Shell.
        this._injectionManager.overrideMethod(
            InputMethod.prototype,
            'vfunc_filter_key_event',
            createFilterKeyOverride(this),
        );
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
    }

    _connectInputSourceManager() {
        this._inputSourceManager = getInputSourceManager();
        this._sourceChangedId = this._inputSourceManager.connect('current-source-changed', () => {
            this._onReset();
        });
    }

    _onFocusOut() {
        this._cursorRect = null;
        this._contextWasEligible = false;
        this._handlers.onFocusOut?.();
    }

    _onReset() {
        this._contextWasEligible = false;
        this._handlers.onReset?.();
    }

    _onCursorLocation(rect) {
        this._cursorRect = normalizeCursorRect(rect);
    }

    _resetIfIneligible() {
        if (this._contextWasEligible && !this._isEligible()) {
            this._contextWasEligible = false;
            this._handlers.onReset?.();
        }
    }

    _onFilterKeyEvent(event) {
        if (!this._isEligible()) {
            if (this._contextWasEligible) {
                this._contextWasEligible = false;
                this._handlers.onReset?.();
            }
            return false;
        }
        this._contextWasEligible = true;

        const translated = translateKeyEvent(event);
        if (!translated) return false;

        return Boolean(this._handlers.onKeyEvent?.(translated));
    }

    _isEligible() {
        if (!Main.inputMethod) return false;
        const currentSource = this._inputSourceManager.currentSource;
        const context = buildEligibilityContext(
            {
                hasFocus: Boolean(Main.inputMethod.currentFocus),
                sessionLocked: Main.sessionMode.isLocked,
                inputSourceType: currentSource ? currentSource.type : null,
                rawPurpose: Main.inputMethod.content_purpose,
                rawHints: Main.inputMethod.content_hints,
            },
            CONTEXT_MAPPINGS,
        );
        return isEligibleContext(context);
    }
}
