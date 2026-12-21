import GLib from 'gi://GLib';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { AccentController } from './src/application/accentController.js';
import { HoldSession } from './src/core/holdSession.js';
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
        this._controller = new AccentController({
            createInputHook: (handlers) => new InputMethodHook(handlers),
            session: new HoldSession(),
            picker: new AccentPicker({
                getAppearanceSettings: () => ({
                    selectionStyle: this._settings?.get_string('selection-style'),
                    scale: this._settings?.get_int('picker-scale'),
                    opacity: this._settings?.get_int('picker-opacity'),
                    selectionOpacity: this._settings?.get_int('selection-opacity'),
                }),
            }),
            timer: createGLibTimer(),
        });
        try {
            this._controller.enable();
            this._indicator = new MojiPanelIndicator(this);
            Main.panel.addToStatusArea(this.uuid, this._indicator);
        } catch (error) {
            this._indicator?.destroy();
            this._indicator = null;
            this._controller?.destroy();
            this._controller = null;
            this._settings = null;
            throw error;
        }
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
        this._controller?.destroy();
        this._controller = null;
        this._settings = null;
    }
}
