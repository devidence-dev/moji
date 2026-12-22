import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {
    DEFAULT_PICKER_BUTTON_OPACITY,
    DEFAULT_PICKER_SCALE,
    DEFAULT_PICKER_TRANSLUCENCY,
    MAX_PICKER_BUTTON_OPACITY,
    MAX_PICKER_SCALE,
    MAX_PICKER_TRANSLUCENCY,
    MIN_PICKER_BUTTON_OPACITY,
    MIN_PICKER_SCALE,
    MIN_PICKER_TRANSLUCENCY,
    resolvePickerButtonOpacity,
    resolvePickerScale,
    resolvePickerShape,
    resolvePickerTranslucency,
    resolveSelectionStyle,
    snapSliderValue,
} from './src/core/appearance.js';
import { SUPPORTED_LANGUAGES } from './src/core/characters.js';
import {
    DEFAULT_HOLD_DELAY_MS,
    MAX_HOLD_DELAY_MS,
    MIN_HOLD_DELAY_MS,
    resolveHoldDelayMs,
} from './src/core/holdSession.js';
import { createPickerPreview } from './src/ui/pickerPreview.js';

const SELECTION_STYLE_KEY = 'selection-style';
const SELECTION_RING_KEY = 'selection-ring';
const PICKER_SHAPE_KEY = 'picker-shape';
const PICKER_SCALE_KEY = 'picker-scale';
const PICKER_TRANSLUCENCY_KEY = 'picker-translucency';
const PICKER_BUTTON_OPACITY_KEY = 'picker-button-opacity';
const LANGUAGES_KEY = 'languages';
const SHOW_PANEL_INDICATOR_KEY = 'show-panel-indicator';
const HOLD_DELAY_MS_KEY = 'hold-delay-ms';

const SELECTION_OPTIONS = [
    { name: 'glass', label: 'Glass' },
    { name: 'moji-gradient', label: 'Moji gradient' },
    { name: 'monochrome', label: 'Monochrome' },
    { name: 'system-accent', label: 'System accent' },
];

const SHAPE_OPTIONS = [
    { name: 'capsule', label: 'Capsule' },
    { name: 'rounded', label: 'Rounded' },
];

const SCALE_STEP = 5;

function readAccentRgb(styleManager) {
    try {
        const rgba = styleManager.get_accent_color_rgba?.();
        if (rgba) return [rgba.red, rgba.green, rgba.blue];
    } catch {
        // Older libadwaita without accent colour API falls back in pickerPreview.js.
    }
    return null;
}

function createChoiceRow(settings, { key, title, subtitle, options, resolve }) {
    const row = new Adw.PreferencesRow({
        activatable: false,
    });

    const container = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 10,
        margin_top: 12,
        margin_bottom: 12,
        margin_start: 12,
        margin_end: 12,
    });

    const header = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
    });

    header.append(
        new Gtk.Label({
            label: title,
            xalign: 0,
            css_classes: ['title'],
        }),
    );

    header.append(
        new Gtk.Label({
            label: subtitle,
            xalign: 0,
            css_classes: ['subtitle', 'dim-label'],
        }),
    );

    const toggleGroup = new Adw.ToggleGroup({
        homogeneous: true,
        halign: Gtk.Align.FILL,
        hexpand: true,
    });

    for (const option of options) {
        toggleGroup.add(new Adw.Toggle({ label: option.label, name: option.name }));
    }

    toggleGroup.active_name = resolve(settings.get_string(key));

    toggleGroup.connect('notify::active-name', () => {
        const next = resolve(toggleGroup.active_name);
        if (settings.get_string(key) !== next) {
            settings.set_string(key, next);
        }
    });

    container.append(header);
    container.append(toggleGroup);
    row.set_child(container);

    const signalId = settings.connect(`changed::${key}`, () => {
        const next = resolve(settings.get_string(key));
        if (toggleGroup.active_name !== next) {
            toggleGroup.active_name = next;
        }
    });

    return { row, signalId };
}

function createSliderRow(settings, config) {
    const row = new Adw.ActionRow({
        title: config.title,
        subtitle: config.subtitle,
    });

    const suffix = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
        valign: Gtk.Align.CENTER,
    });

    const step = config.step ?? SCALE_STEP;
    const detent = config.detent ?? 3;
    const unit = config.unit ?? '%';
    const initialValue = config.resolve(settings.get_int(config.key));
    const adjustment = new Gtk.Adjustment({
        lower: config.min,
        upper: config.max,
        step_increment: step,
        page_increment: step * 2,
    });
    adjustment.set_value(initialValue);

    const scale = new Gtk.Scale({
        orientation: Gtk.Orientation.HORIZONTAL,
        adjustment,
        draw_value: false,
        hexpand: false,
        width_request: 180,
        round_digits: 0,
    });
    scale.set_value(initialValue);
    scale.add_mark(config.defaultValue, Gtk.PositionType.BOTTOM, 'Default');

    const valueLabel = new Gtk.Label({
        label: `${initialValue}${unit}`,
        width_chars: config.widthChars ?? 4,
        xalign: 1,
        css_classes: ['numeric'],
    });

    scale.connect('value-changed', () => {
        const snapped = config.resolve(snapSliderValue(scale.get_value(), config.defaultValue, step, detent));
        if (Math.abs(scale.get_value() - snapped) > 0.01) scale.set_value(snapped);
        valueLabel.label = `${snapped}${unit}`;
        if (settings.get_int(config.key) !== snapped) {
            settings.set_int(config.key, snapped);
        }
    });

    suffix.append(scale);
    suffix.append(valueLabel);
    row.add_suffix(suffix);

    const signalId = settings.connect(`changed::${config.key}`, () => {
        const nextValue = config.resolve(settings.get_int(config.key));
        valueLabel.label = `${nextValue}${unit}`;
        if (Math.round(scale.get_value()) !== nextValue) {
            scale.set_value(nextValue);
        }
    });

    return { row, signalId };
}

function createLanguagesGroup(settings) {
    const group = new Adw.PreferencesGroup({
        title: 'Languages',
        description:
            'When several languages use the same key, the one higher in this list comes first. With none selected, Moji follows the system language.',
    });

    let isSyncing = false;
    const rows = SUPPORTED_LANGUAGES.map((lang) => {
        const row = new Adw.SwitchRow({ title: lang.label });
        group.add(row);
        return { code: lang.code, row };
    });

    const syncFromSettings = () => {
        const activeCodes = new Set(settings.get_strv(LANGUAGES_KEY));
        isSyncing = true;
        try {
            for (const { code, row } of rows) {
                const nextActive = activeCodes.has(code);
                if (row.active !== nextActive) {
                    row.active = nextActive;
                }
            }
        } finally {
            isSyncing = false;
        }
    };

    for (const { row } of rows) {
        row.connect('notify::active', () => {
            if (isSyncing) return;
            const enabledCodes = rows.filter((entry) => entry.row.active).map((entry) => entry.code);
            settings.set_strv(LANGUAGES_KEY, enabledCodes);
            // Same stored value emits no 'changed' signal; resync so rows show what is active.
            syncFromSettings();
        });
    }

    syncFromSettings();
    const signalId = settings.connect(`changed::${LANGUAGES_KEY}`, syncFromSettings);

    return { group, signalId };
}

function createGeneralPage(settings) {
    const page = new Adw.PreferencesPage({
        title: 'General',
        icon_name: 'preferences-system-symbolic',
    });
    const generalGroup = new Adw.PreferencesGroup({
        title: 'General',
    });
    const holdDelayRow = createSliderRow(settings, {
        key: HOLD_DELAY_MS_KEY,
        title: 'Hold delay',
        subtitle: 'Time a key must be held before the picker opens',
        min: MIN_HOLD_DELAY_MS,
        max: MAX_HOLD_DELAY_MS,
        defaultValue: DEFAULT_HOLD_DELAY_MS,
        step: 25,
        detent: 20,
        unit: ' ms',
        widthChars: 7,
        resolve: resolveHoldDelayMs,
    });
    const indicatorRow = new Adw.SwitchRow({
        title: 'Show icon in top bar',
    });
    settings.bind(SHOW_PANEL_INDICATOR_KEY, indicatorRow, 'active', Gio.SettingsBindFlags.DEFAULT);
    generalGroup.add(holdDelayRow.row);
    generalGroup.add(indicatorRow);
    page.add(generalGroup);

    return { page, signalIds: [holdDelayRow.signalId] };
}

function createAppearancePage(settings, styleManager) {
    const page = new Adw.PreferencesPage({
        title: 'Appearance',
        icon_name: 'preferences-desktop-appearance-symbolic',
    });
    const appearanceGroup = new Adw.PreferencesGroup({
        title: 'Picker Appearance',
    });
    const styleRow = createChoiceRow(settings, {
        key: SELECTION_STYLE_KEY,
        title: 'Selection highlight',
        subtitle: 'Style used to highlight the selected character',
        options: SELECTION_OPTIONS,
        resolve: resolveSelectionStyle,
    });
    const ringRow = new Adw.SwitchRow({
        title: 'White ring',
        subtitle: 'Outline around the selected character, on dark glass',
    });
    settings.bind(SELECTION_RING_KEY, ringRow, 'active', Gio.SettingsBindFlags.DEFAULT);
    const shapeRow = createChoiceRow(settings, {
        key: PICKER_SHAPE_KEY,
        title: 'Popup shape',
        subtitle: 'Corners of the popup and of the selected character',
        options: SHAPE_OPTIONS,
        resolve: resolvePickerShape,
    });
    const scaleRow = createSliderRow(settings, {
        key: PICKER_SCALE_KEY,
        title: 'Popup size',
        subtitle: 'Scale of the accent picker',
        min: MIN_PICKER_SCALE,
        max: MAX_PICKER_SCALE,
        defaultValue: DEFAULT_PICKER_SCALE,
        resolve: resolvePickerScale,
    });
    const translucencyRow = createSliderRow(settings, {
        key: PICKER_TRANSLUCENCY_KEY,
        title: 'Glass translucency',
        subtitle: 'How much of the backdrop shows through the glass surface',
        min: MIN_PICKER_TRANSLUCENCY,
        max: MAX_PICKER_TRANSLUCENCY,
        defaultValue: DEFAULT_PICKER_TRANSLUCENCY,
        resolve: resolvePickerTranslucency,
    });
    const buttonOpacityRow = createSliderRow(settings, {
        key: PICKER_BUTTON_OPACITY_KEY,
        title: 'Button highlight',
        subtitle: 'Strength of the highlight on the selected character',
        min: MIN_PICKER_BUTTON_OPACITY,
        max: MAX_PICKER_BUTTON_OPACITY,
        defaultValue: DEFAULT_PICKER_BUTTON_OPACITY,
        resolve: resolvePickerButtonOpacity,
    });

    appearanceGroup.add(styleRow.row);
    appearanceGroup.add(ringRow);
    appearanceGroup.add(shapeRow.row);
    appearanceGroup.add(scaleRow.row);
    appearanceGroup.add(translucencyRow.row);
    appearanceGroup.add(buttonOpacityRow.row);

    const readPreviewState = () => ({
        selectionStyle: resolveSelectionStyle(settings.get_string(SELECTION_STYLE_KEY)),
        ring: settings.get_boolean(SELECTION_RING_KEY),
        shape: resolvePickerShape(settings.get_string(PICKER_SHAPE_KEY)),
        scale: resolvePickerScale(settings.get_int(PICKER_SCALE_KEY)),
        translucency: resolvePickerTranslucency(settings.get_int(PICKER_TRANSLUCENCY_KEY)),
        buttonOpacity: resolvePickerButtonOpacity(settings.get_int(PICKER_BUTTON_OPACITY_KEY)),
        highContrast: Boolean(styleManager.high_contrast),
        // The real picker follows the backdrop; the preview follows the system style to stand in for it.
        lightGlass: !styleManager.dark && !styleManager.high_contrast,
        accentRgb: readAccentRgb(styleManager),
    });
    const preview = createPickerPreview(readPreviewState());
    const previewGroup = new Adw.PreferencesGroup({ title: 'Preview' });
    previewGroup.add(preview.actor);

    page.add(appearanceGroup);
    page.add(previewGroup);

    const updatePreview = () => {
        preview.update(readPreviewState());
    };

    const signalIds = [
        styleRow.signalId,
        shapeRow.signalId,
        scaleRow.signalId,
        translucencyRow.signalId,
        buttonOpacityRow.signalId,
        settings.connect(`changed::${SELECTION_STYLE_KEY}`, updatePreview),
        settings.connect(`changed::${SELECTION_RING_KEY}`, updatePreview),
        settings.connect(`changed::${PICKER_SHAPE_KEY}`, updatePreview),
        settings.connect(`changed::${PICKER_SCALE_KEY}`, updatePreview),
        settings.connect(`changed::${PICKER_TRANSLUCENCY_KEY}`, updatePreview),
        settings.connect(`changed::${PICKER_BUTTON_OPACITY_KEY}`, updatePreview),
    ];

    const styleSignalIds = [
        styleManager.connect('notify::high-contrast', updatePreview),
        styleManager.connect('notify::dark', updatePreview),
        styleManager.connect('notify::accent-color', updatePreview),
    ];

    return { page, signalIds, styleSignalIds };
}

function createLanguagesPage(settings) {
    const page = new Adw.PreferencesPage({
        title: 'Languages',
        icon_name: 'preferences-desktop-locale-symbolic',
    });
    const languages = createLanguagesGroup(settings);
    page.add(languages.group);

    return { page, signalIds: [languages.signalId] };
}

export default class MojiPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const styleManager = Adw.StyleManager.get_default();
        window.set_default_size(680, 720);

        const general = createGeneralPage(settings);
        const appearance = createAppearancePage(settings, styleManager);
        const languages = createLanguagesPage(settings);

        window.add(general.page);
        window.add(appearance.page);
        window.add(languages.page);

        window.connect('close-request', () => {
            for (const signalId of [...general.signalIds, ...appearance.signalIds, ...languages.signalIds]) {
                settings.disconnect(signalId);
            }
            for (const signalId of appearance.styleSignalIds) {
                styleManager.disconnect(signalId);
            }
            return false;
        });
    }
}
