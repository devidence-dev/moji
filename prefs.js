import Adw from 'gi://Adw';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class MojiPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const page = new Adw.PreferencesPage({
            title: this.gettext('General'),
            icon_name: 'preferences-system-symbolic',
        });
        const group = new Adw.PreferencesGroup({
            title: this.gettext('Moji'),
            description: this.gettext('Accent picker preferences will be available when the input prototype is ready.'),
        });
        page.add(group);
        window.add(page);
    }
}
