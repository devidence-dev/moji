// Unverified GNOME 50 API: GI Clutter module and Shell ES module resource paths are not verified on this host.
import Clutter from 'gi://Clutter';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { InputMethod } from 'resource:///org/gnome/shell/misc/inputMethod.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { getInputSourceManager } from 'resource:///org/gnome/shell/ui/status/keyboard.js';
import { isEligibleContext, isEligibleModifiers } from '../core/eligibility.js';
import {
    createPurposeMap,
    InputContextTracker,
    mapModifiers,
    mapPickerDigit,
    normalizeCursorRect,
} from '../core/inputContext.js';

// Unverified GNOME 50 API: Clutter.InputContentPurpose enum member names.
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
    [Clutter.InputContentPurpose.PIN, 'pin'],
    [Clutter.InputContentPurpose.DATE, 'date'],
    [Clutter.InputContentPurpose.TIME, 'time'],
    [Clutter.InputContentPurpose.DATETIME, 'datetime'],
    [Clutter.InputContentPurpose.TERMINAL, 'terminal'],
]);

// Unverified GNOME 50 API: Clutter.InputContentHintFlags.HIDDEN_TEXT and SENSITIVE_DATA.
const CONTENT_HINT_FLAGS = Object.freeze({
    hiddenText: Clutter.InputContentHintFlags.HIDDEN_TEXT,
    sensitiveData: Clutter.InputContentHintFlags.SENSITIVE_DATA,
});

const CONTEXT_MAPPINGS = Object.freeze({
    purposeMap: CONTENT_PURPOSE_NAMES,
    hintFlags: CONTENT_HINT_FLAGS,
});

// Unverified GNOME 50 API: Clutter.ModifierType bitmask member names.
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

// Unverified GNOME 50 API: Clutter.KEY_* keysym constant names.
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

// Unverified GNOME 50 API: Clutter.KEY_* modifier keysym constant names.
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
    // Unverified GNOME 50 API: Clutter.EventType.KEY_PRESS and KEY_RELEASE.
    if (eventType === Clutter.EventType.KEY_PRESS) return 'press';
    if (eventType === Clutter.EventType.KEY_RELEASE) return 'release';
    return null;
}

function translateKeyEvent(event) {
    if (!event) return null;

    // Unverified GNOME 50 API: Clutter.KeyEvent methods (type, get_key_code, get_key_symbol, get_state, get_flags).
    const type = mapEventType(event.type());
    if (!type) return null;

    const keyId = event.get_key_code();
    const keySymbol = event.get_key_symbol();

    // Unverified GNOME 50 API: Clutter.keysym_to_unicode availability and return semantics.
    const unicode = Clutter.keysym_to_unicode(keySymbol);
    const character = unicode > 0 ? String.fromCodePoint(unicode) : null;

    // Unverified GNOME 50 API: Clutter.EventFlags.FLAG_REPEATED availability.
    const isRepeat = (event.get_flags() & Clutter.EventFlags.FLAG_REPEATED) !== 0;

    return {
        type,
        keyId,
        character,
        // Unverified Clutter assumption: get_key_code() uses XKB keycodes (evdev + 8), 10-18 for number row 1-9.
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
                // Unverified GNOME 50 API: returning true without notify_key_event drops the key event.
                return true;
            }
            return originalMethod.call(this, event);
        };
}

function createFocusInOverride(hook) {
    return (originalMethod) =>
        function (focus) {
            if (this === Main.inputMethod) hook._onFocusIn(focus);
            return originalMethod.call(this, focus);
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

function createUpdateContentPurposeOverride(hook) {
    return (originalMethod) =>
        function (purpose) {
            if (this === Main.inputMethod) hook._onUpdateContentPurpose(purpose);
            return originalMethod.call(this, purpose);
        };
}

function createUpdateContentHintsOverride(hook) {
    return (originalMethod) =>
        function (hints) {
            if (this === Main.inputMethod) hook._onUpdateContentHints(hints);
            return originalMethod.call(this, hints);
        };
}

/**
 * Thin GNOME Shell InputMethod adapter.
 * Overrides InputMethod prototype vfuncs via InjectionManager, tracks raw Clutter content
 * purpose and hints, enforces context eligibility, commits text, tracks the latest cursor
 * rectangle, and restores everything on destroy().
 */
export class InputMethodHook {
    _injectionManager = null;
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
        this._contextTracker = new InputContextTracker();
    }

    enable() {
        if (this._enabled) return;

        // Unverified assumption: pre-existing focus state on enable() is unknown, so keys pass through
        // until vfunc_focus_in and content purpose/hints updates are observed.
        this._injectionManager = new InjectionManager();
        this._contextTracker.clear();
        this._cursorRect = null;
        this._contextWasEligible = false;

        try {
            this._installOverrides();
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
        // Unverified GNOME 50 API: Main.inputMethod.commit(text) inserts Unicode directly in plain xkb mode.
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

        if (this._injectionManager) {
            this._injectionManager.clear();
            this._injectionManager = null;
        }

        this._contextTracker.clear();
        this._cursorRect = null;
        this._contextWasEligible = false;
    }

    _installOverrides() {
        // Unverified GNOME 50 API: InputMethod.prototype vfunc names and InjectionManager override support.
        // Unverified assumption: Mutter reports raw Clutter purpose and hints via vfunc_update_content_purpose
        // and vfunc_update_content_hints (either before or after vfunc_focus_in); unreported values stay unknown
        // so keys pass through rather than assuming normal defaults.
        this._injectionManager.overrideMethod(
            InputMethod.prototype,
            'vfunc_filter_key_event',
            createFilterKeyOverride(this),
        );
        this._injectionManager.overrideMethod(InputMethod.prototype, 'vfunc_focus_in', createFocusInOverride(this));
        this._injectionManager.overrideMethod(InputMethod.prototype, 'vfunc_focus_out', createFocusOutOverride(this));
        this._injectionManager.overrideMethod(InputMethod.prototype, 'vfunc_reset', createResetOverride(this));
        this._injectionManager.overrideMethod(
            InputMethod.prototype,
            'vfunc_set_cursor_location',
            createCursorLocationOverride(this),
        );
        this._injectionManager.overrideMethod(
            InputMethod.prototype,
            'vfunc_update_content_purpose',
            createUpdateContentPurposeOverride(this),
        );
        this._injectionManager.overrideMethod(
            InputMethod.prototype,
            'vfunc_update_content_hints',
            createUpdateContentHintsOverride(this),
        );
    }

    _connectInputSourceManager() {
        // Unverified GNOME 50 API: getInputSourceManager() and 'current-source-changed' signal.
        this._inputSourceManager = getInputSourceManager();
        this._sourceChangedId = this._inputSourceManager.connect('current-source-changed', () => {
            this._onReset();
        });
    }

    _onFocusIn(focus) {
        const { previousFocusLost, focusChanged } = this._contextTracker.focusIn(focus);
        if (previousFocusLost) {
            this._handlers.onFocusOut?.();
        }
        if (focusChanged) {
            this._cursorRect = null;
            this._contextWasEligible = false;
        }
    }

    _onFocusOut() {
        this._contextTracker.focusOut();
        this._cursorRect = null;
        this._contextWasEligible = false;
        this._handlers.onFocusOut?.();
    }

    _onReset() {
        this._contextWasEligible = false;
        this._handlers.onReset?.();
    }

    _onCursorLocation(rect) {
        // Unverified GNOME 50 API: vfunc_set_cursor_location rect shape (Graphene.Rect vs flat x/y/width/height).
        this._cursorRect = normalizeCursorRect(rect);
    }

    _onUpdateContentPurpose(purpose) {
        this._contextTracker.updateContentPurpose(purpose);
        this._resetIfIneligible();
    }

    _onUpdateContentHints(hints) {
        this._contextTracker.updateContentHints(hints);
        this._resetIfIneligible();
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
        // Unverified GNOME 50 API: Main.sessionMode.isLocked and inputSourceManager.currentSource.type.
        const currentSource = this._inputSourceManager.currentSource;
        const context = this._contextTracker.toEligibilityContext(
            {
                sessionLocked: Main.sessionMode.isLocked,
                inputSourceType: currentSource ? currentSource.type : null,
            },
            CONTEXT_MAPPINGS,
        );
        return isEligibleContext(context);
    }
}
