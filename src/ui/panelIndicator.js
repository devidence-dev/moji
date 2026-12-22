import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import St from 'gi://St';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

/**
 * Passive top-panel status indicator providing quick access to Moji Preferences.
 * Never grabs keyboard focus, never intercepts key events, and never displays typed text.
 */
export const MojiPanelIndicator = GObject.registerClass(
    class MojiPanelIndicator extends PanelMenu.Button {
        _init(extension) {
            super._init(0.0, 'Moji');
            this._extension = extension;

            const iconFile = extension.dir.get_child('icons').get_child('moji-symbolic.svg');
            this._icon = new St.Icon({
                gicon: new Gio.FileIcon({ file: iconFile }),
                style_class: 'system-status-icon',
            });
            this.add_child(this._icon);

            this.menu.addAction('Preferences', () => {
                this._extension?.openPreferences();
            });
        }

        destroy() {
            this._icon = null;
            this._extension = null;
            super.destroy();
        }
    },
);
