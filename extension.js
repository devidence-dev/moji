// Unverified GNOME 50 API: GI GLib module and Shell Extension base class resource path.
import GLib from 'gi://GLib';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { AccentController } from './src/application/accentController.js';
import { HoldSession } from './src/core/holdSession.js';
import { InputMethodHook } from './src/platform/inputMethodHook.js';
import { AccentPicker } from './src/ui/picker.js';

function createGLibTimer() {
    return {
        add(delayMs, callback) {
            // Unverified GNOME 50 API: GLib.timeout_add, PRIORITY_DEFAULT, and SOURCE_REMOVE.
            return GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
                callback();
                return GLib.SOURCE_REMOVE;
            });
        },
        remove(id) {
            // Unverified GNOME 50 API: GLib.source_remove.
            GLib.source_remove(id);
        },
    };
}

export default class MojiExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        const controller = new AccentController({
            createInputHook: (handlers) => new InputMethodHook(handlers),
            session: new HoldSession(),
            picker: new AccentPicker(),
            timer: createGLibTimer(),
        });
        try {
            controller.enable();
        } catch (error) {
            controller.destroy();
            this._settings = null;
            throw error;
        }
        this._controller = controller;
    }

    disable() {
        this._controller?.destroy();
        this._controller = null;
        this._settings = null;
    }
}
