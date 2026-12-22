import GLib from 'gi://GLib';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { AccentController } from './src/application/accentController.js';
import { getVariants, resolveLanguages } from './src/core/characters.js';
import { HoldSession, resolveHoldDelayMs } from './src/core/holdSession.js';
import { InputMethodHook } from './src/platform/inputMethodHook.js';
import { MojiPanelIndicator } from './src/ui/panelIndicator.js';
import { AccentPicker } from './src/ui/picker.js';

function createGLibTimer() {
    return {
        add(delayMs, callback) {
            return GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
                callback();
                return GLib.SOURCE_REMOVE;
            });
        },
        remove(id) {
            GLib.source_remove(id);
        },
    };
}

export default class MojiExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._languages = resolveLanguages(this._settings.get_strv('languages'), GLib.get_language_names());
        this._languagesChangedId = this._settings.connect('changed::languages', () => {
            this._languages = resolveLanguages(this._settings.get_strv('languages'), GLib.get_language_names());
        });
        try {
            const session = new HoldSession({
                holdDelayMs: resolveHoldDelayMs(this._settings.get_int('hold-delay-ms')),
                getVariants: (character) => getVariants(character, this._languages),
            });
            this._holdDelayChangedId = this._settings.connect('changed::hold-delay-ms', () => {
                session.setHoldDelayMs(this._settings.get_int('hold-delay-ms'));
            });
            this._controller = new AccentController({
                createInputHook: (handlers) => new InputMethodHook(handlers),
                session,
                picker: new AccentPicker({
                    getAppearanceSettings: () => ({
                        selectionStyle: this._settings?.get_string('selection-style'),
                        ring: this._settings?.get_boolean('selection-ring'),
                        shape: this._settings?.get_string('picker-shape'),
                        scale: this._settings?.get_int('picker-scale'),
                        translucency: this._settings?.get_int('picker-translucency'),
                        buttonOpacity: this._settings?.get_int('picker-button-opacity'),
                    }),
                }),
                timer: createGLibTimer(),
            });
            this._controller.enable();
            this._indicatorChangedId = this._settings.connect('changed::show-panel-indicator', () => {
                this._syncPanelIndicator();
            });
            this._syncPanelIndicator();
        } catch (error) {
            this._cleanup();
            throw error;
        }
    }

    disable() {
        this._cleanup();
    }

    _syncPanelIndicator() {
        const showIndicator = this._settings?.get_boolean('show-panel-indicator') ?? true;
        if (showIndicator) {
            if (!this._indicator) {
                this._indicator = new MojiPanelIndicator(this);
                Main.panel.addToStatusArea(this.uuid, this._indicator);
            }
            return;
        }
        this._indicator?.destroy();
        this._indicator = null;
    }

    _cleanup() {
        if (this._languagesChangedId && this._settings) {
            this._settings.disconnect(this._languagesChangedId);
        }
        this._languagesChangedId = 0;
        if (this._indicatorChangedId && this._settings) {
            this._settings.disconnect(this._indicatorChangedId);
        }
        this._indicatorChangedId = 0;
        if (this._holdDelayChangedId && this._settings) {
            this._settings.disconnect(this._holdDelayChangedId);
        }
        this._holdDelayChangedId = 0;
        this._languages = [];
        this._indicator?.destroy();
        this._indicator = null;
        this._controller?.destroy();
        this._controller = null;
        this._settings = null;
    }
}
