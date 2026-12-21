import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import St from 'gi://St';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

/**
 * Passive top-panel status indicator providing quick access to Moji Preferences.
 * Never grabs keyboard focus, never intercepts key events, and never displays typed text.
 */
export const MojiPanelIndicator = GObject.registerClass(
    class MojiPanelIndicator extends PanelMenu.Button {
        _init(extension) {
            super._init(0.0, 'Moji');
            this._extension = extension;
            this._preferencesItem = null;
            this._preferencesActivatedId = 0;

            const iconFile = extension.dir.get_child('icons').get_child('moji-symbolic.svg');
            this._icon = new St.Icon({
                gicon: new Gio.FileIcon({ file: iconFile }),
                style_class: 'system-status-icon',
            });
            this.add_child(this._icon);

            const titleItem = new PopupMenu.PopupMenuItem('Moji', {
                reactive: false,
                can_focus: false,
            });
            titleItem.label.add_style_class_name('popup-subtitle-menu-item');
            this.menu.addMenuItem(titleItem);

            this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

            this._preferencesItem = new PopupMenu.PopupMenuItem('Preferences');
            this._preferencesActivatedId = this._preferencesItem.connect('activate', () => {
                this._extension?.openPreferences();
            });
            this.menu.addMenuItem(this._preferencesItem);
        }

        destroy() {
            if (this._preferencesItem && this._preferencesActivatedId) {
                this._preferencesItem.disconnect(this._preferencesActivatedId);
            }
            this._preferencesActivatedId = 0;
            this._preferencesItem = null;
            this._icon = null;
            this._extension = null;
            super.destroy();
        }
    },
);
