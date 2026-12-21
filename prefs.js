import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {
    APPEARANCE_PALETTE,
    DEFAULT_PICKER_OPACITY,
    DEFAULT_PICKER_SCALE,
    DEFAULT_SELECTION_OPACITY,
    MAX_PICKER_OPACITY,
    MAX_PICKER_SCALE,
    MAX_SELECTION_OPACITY,
    MIN_PICKER_OPACITY,
    MIN_PICKER_SCALE,
    MIN_SELECTION_OPACITY,
    computePickerColors,
    computePickerMetrics,
    resolvePickerOpacity,
    resolvePickerScale,
    resolveSelectionOpacity,
    resolveSelectionStyle,
    snapSliderValue,
} from './src/core/appearance.js';
import { SUPPORTED_LANGUAGES, resolveLanguages } from './src/core/characters.js';
import {
    DEFAULT_HOLD_DELAY_MS,
    MAX_HOLD_DELAY_MS,
    MIN_HOLD_DELAY_MS,
    resolveHoldDelayMs,
} from './src/core/holdSession.js';

const SELECTION_STYLE_KEY = 'selection-style';
const PICKER_SCALE_KEY = 'picker-scale';
const PICKER_OPACITY_KEY = 'picker-opacity';
const SELECTION_OPACITY_KEY = 'selection-opacity';
const LANGUAGES_KEY = 'languages';
const SHOW_PANEL_INDICATOR_KEY = 'show-panel-indicator';
const HOLD_DELAY_MS_KEY = 'hold-delay-ms';

const SELECTION_OPTIONS = [
    { name: 'moji-gradient', label: 'Moji gradient' },
    { name: 'monochrome', label: 'Monochrome' },
    { name: 'system-accent', label: 'System accent' },
];

const SCALE_STEP = 5;

function getAppearance(styleManager) {
    if (styleManager.high_contrast) {
        return 'high-contrast';
    }
    return styleManager.dark ? 'dark' : 'light';
}

function getPreviewBackdropCss(appearance) {
    if (appearance === 'high-contrast') {
        return 'background-color: #000000; border: 1px solid #ffffff;';
    }
    if (appearance === 'light') {
        return (
            'background-color: #deddda;' +
            'background-image: repeating-linear-gradient(' +
            '45deg, rgba(255, 255, 255, 0.55) 0, rgba(255, 255, 255, 0.55) 12px,' +
            'transparent 12px, transparent 24px);' +
            'border: 1px solid alpha(currentColor, 0.12);'
        );
    }
    return (
        'background-color: #242428;' +
        'background-image: repeating-linear-gradient(' +
        '45deg, rgba(255, 255, 255, 0.08) 0, rgba(255, 255, 255, 0.08) 12px,' +
        'transparent 12px, transparent 24px);' +
        'border: 1px solid alpha(currentColor, 0.12);'
    );
}

function getPaletteMode(appearance) {
    return APPEARANCE_PALETTE[appearance] ?? APPEARANCE_PALETTE.dark;
}

function getPanelBorderCss(appearance) {
    const { panelBorder, panelShadow } = getPaletteMode(appearance);
    return `border: ${panelBorder}; box-shadow: ${panelShadow};`;
}

function getUnselectedTextColors(appearance) {
    const { unselectedChar, unselectedIndex } = getPaletteMode(appearance);
    return { char: unselectedChar, index: unselectedIndex };
}

function getSelectedTileCss(style, appearance, colors) {
    if (style === 'monochrome') {
        if (appearance === 'high-contrast') {
            return 'background-color: #ffffff; color: #111111; border: 1px solid #ffffff;';
        }
        const fg = appearance === 'light' ? '#f6f5f4' : '#1c1c1e';
        return `background-color: ${colors.monochromeBackground}; color: ${fg};`;
    }

    if (style === 'system-accent') {
        if (appearance === 'high-contrast') {
            return 'background-color: var(--accent-bg-color); color: var(--accent-fg-color); border: 1px solid #ffffff;';
        }
        return (
            `background-color: color-mix(in srgb, var(--accent-bg-color) ${colors.selectionOpacity}%, transparent);` +
            'color: var(--accent-fg-color);'
        );
    }

    const border = appearance === 'high-contrast' ? 'border: 1px solid #ffffff;' : '';
    return (
        `background-image: linear-gradient(to right, ${colors.gradientStart}, ${colors.gradientEnd});` +
        `color: #ffffff; ${border}`
    );
}

function buildPreviewCss({ appearance, style, scale, opacity, selectionOpacity }) {
    const metrics = computePickerMetrics(scale);
    const colors = computePickerColors({ appearance, opacity, selectionOpacity });
    const backdrop = getPreviewBackdropCss(appearance);
    const panelBorder = getPanelBorderCss(appearance);
    const unselected = getUnselectedTextColors(appearance);
    const selectedTile = getSelectedTileCss(style, appearance, colors);

    return `
        .moji-preview-backdrop {
            min-height: 140px;
            border-radius: 12px;
            padding: 20px;
            ${backdrop}
        }
        .moji-preview-panel {
            background-color: ${colors.panelBackground};
            border-radius: ${metrics.panelRadiusPx}px;
            padding: ${metrics.panelPaddingPx}px;
            ${panelBorder}
        }
        .moji-preview-tile {
            min-width: ${metrics.itemMinWidthPx}px;
            padding: ${metrics.itemPaddingVPx}px ${metrics.itemPaddingHPx}px;
            border-radius: ${metrics.itemRadiusPx}px;
        }
        .moji-preview-tile-selected {
            ${selectedTile}
        }
        .moji-preview-char {
            font-size: ${metrics.charFontSizePt}pt;
            font-weight: 500;
            color: ${unselected.char};
        }
        .moji-preview-index {
            font-size: ${metrics.indexFontSizePt}pt;
            font-weight: 600;
            color: ${unselected.index};
        }
        .moji-preview-tile-selected .moji-preview-char,
        .moji-preview-tile-selected .moji-preview-index {
            color: inherit;
        }
    `;
}

function createPreviewTile(charText, indexText, selected) {
    const tile = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.CENTER,
        css_classes: selected ? ['moji-preview-tile', 'moji-preview-tile-selected'] : ['moji-preview-tile'],
    });

    const charLabel = new Gtk.Label({
        label: charText,
        halign: Gtk.Align.CENTER,
        css_classes: ['moji-preview-char'],
    });

    const indexLabel = new Gtk.Label({
        label: indexText,
        halign: Gtk.Align.CENTER,
        css_classes: ['moji-preview-index'],
    });

    tile.append(charLabel);
    tile.append(indexLabel);
    return tile;
}

function createPreviewGroup() {
    const group = new Adw.PreferencesGroup({
        title: 'Preview',
    });

    const backdrop = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        halign: Gtk.Align.FILL,
        valign: Gtk.Align.CENTER,
        hexpand: true,
        css_classes: ['moji-preview-backdrop'],
    });

    const panel = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.CENTER,
        hexpand: true,
        css_classes: ['moji-preview-panel'],
    });

    const tileOne = createPreviewTile('ú', '1', true);
    const tileTwo = createPreviewTile('ü', '2', false);

    panel.append(tileOne);
    panel.append(tileTwo);
    backdrop.append(panel);
    group.add(backdrop);

    return { group, panel, tiles: [tileOne, tileTwo] };
}

function createSelectionStyleRow(settings) {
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
            label: 'Selection highlight',
            xalign: 0,
            css_classes: ['title'],
        }),
    );

    header.append(
        new Gtk.Label({
            label: 'Style used to highlight the selected character',
            xalign: 0,
            css_classes: ['subtitle', 'dim-label'],
        }),
    );

    const toggleGroup = new Adw.ToggleGroup({
        homogeneous: true,
        halign: Gtk.Align.FILL,
        hexpand: true,
    });

    for (const option of SELECTION_OPTIONS) {
        toggleGroup.add(new Adw.Toggle({ label: option.label, name: option.name }));
    }

    toggleGroup.active_name = resolveSelectionStyle(settings.get_string(SELECTION_STYLE_KEY));

    toggleGroup.connect('notify::active-name', () => {
        const nextStyle = resolveSelectionStyle(toggleGroup.active_name);
        if (settings.get_string(SELECTION_STYLE_KEY) !== nextStyle) {
            settings.set_string(SELECTION_STYLE_KEY, nextStyle);
        }
    });

    container.append(header);
    container.append(toggleGroup);
    row.set_child(container);

    const signalId = settings.connect(`changed::${SELECTION_STYLE_KEY}`, () => {
        const nextStyle = resolveSelectionStyle(settings.get_string(SELECTION_STYLE_KEY));
        if (toggleGroup.active_name !== nextStyle) {
            toggleGroup.active_name = nextStyle;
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
    scale.add_mark(config.defaultValue, Gtk.PositionType.BOTTOM, null);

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
        const activeCodes = new Set(resolveLanguages(settings.get_strv(LANGUAGES_KEY), GLib.get_language_names()));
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

export default class MojiPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const styleManager = Adw.StyleManager.get_default();
        const display = Gdk.Display.get_default();
        const cssProvider = new Gtk.CssProvider();

        if (display) {
            Gtk.StyleContext.add_provider_for_display(display, cssProvider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
        }

        const page = new Adw.PreferencesPage({
            title: 'Appearance',
            icon_name: 'preferences-desktop-appearance-symbolic',
        });

        const preview = createPreviewGroup();
        const appearanceGroup = new Adw.PreferencesGroup({
            title: 'Picker Appearance',
        });

        const styleRow = createSelectionStyleRow(settings);
        const scaleRow = createSliderRow(settings, {
            key: PICKER_SCALE_KEY,
            title: 'Popup size',
            subtitle: 'Scale of the accent picker',
            min: MIN_PICKER_SCALE,
            max: MAX_PICKER_SCALE,
            defaultValue: DEFAULT_PICKER_SCALE,
            resolve: resolvePickerScale,
        });
        const opacityRow = createSliderRow(settings, {
            key: PICKER_OPACITY_KEY,
            title: 'Background opacity',
            subtitle: 'Glass surface translucency',
            min: MIN_PICKER_OPACITY,
            max: MAX_PICKER_OPACITY,
            defaultValue: DEFAULT_PICKER_OPACITY,
            resolve: resolvePickerOpacity,
        });
        const selectionOpacityRow = createSliderRow(settings, {
            key: SELECTION_OPACITY_KEY,
            title: 'Highlight opacity',
            subtitle: 'Selected character highlight translucency',
            min: MIN_SELECTION_OPACITY,
            max: MAX_SELECTION_OPACITY,
            defaultValue: DEFAULT_SELECTION_OPACITY,
            resolve: resolveSelectionOpacity,
        });

        appearanceGroup.add(styleRow.row);
        appearanceGroup.add(scaleRow.row);
        appearanceGroup.add(opacityRow.row);
        appearanceGroup.add(selectionOpacityRow.row);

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
            title: 'Show panel indicator',
            subtitle: 'Display the Moji icon in the top bar',
        });
        settings.bind(SHOW_PANEL_INDICATOR_KEY, indicatorRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        generalGroup.add(holdDelayRow.row);
        generalGroup.add(indicatorRow);

        const languagesPage = new Adw.PreferencesPage({
            title: 'Languages',
            icon_name: 'preferences-desktop-locale-symbolic',
        });
        const languages = createLanguagesGroup(settings);
        languagesPage.add(languages.group);

        page.add(preview.group);
        page.add(appearanceGroup);
        page.add(generalGroup);
        window.set_default_size(640, 780);
        window.add(page);
        window.add(languagesPage);

        const updatePreview = () => {
            const appearance = getAppearance(styleManager);
            const style = resolveSelectionStyle(settings.get_string(SELECTION_STYLE_KEY));
            const scale = resolvePickerScale(settings.get_int(PICKER_SCALE_KEY));
            const opacity = resolvePickerOpacity(settings.get_int(PICKER_OPACITY_KEY));
            const selectionOpacity = resolveSelectionOpacity(settings.get_int(SELECTION_OPACITY_KEY));
            const metrics = computePickerMetrics(scale);

            preview.panel.spacing = metrics.panelSpacingPx;
            for (const tile of preview.tiles) {
                tile.spacing = metrics.itemSpacingPx;
            }

            cssProvider.load_from_string(buildPreviewCss({ appearance, style, scale, opacity, selectionOpacity }));
        };

        updatePreview();

        const settingsSignalIds = [
            styleRow.signalId,
            scaleRow.signalId,
            opacityRow.signalId,
            selectionOpacityRow.signalId,
            holdDelayRow.signalId,
            languages.signalId,
            settings.connect(`changed::${SELECTION_STYLE_KEY}`, updatePreview),
            settings.connect(`changed::${PICKER_SCALE_KEY}`, updatePreview),
            settings.connect(`changed::${PICKER_OPACITY_KEY}`, updatePreview),
            settings.connect(`changed::${SELECTION_OPACITY_KEY}`, updatePreview),
        ];

        const styleSignalIds = [
            styleManager.connect('notify::dark', updatePreview),
            styleManager.connect('notify::high-contrast', updatePreview),
        ];

        window.connect('close-request', () => {
            for (const signalId of settingsSignalIds) {
                settings.disconnect(signalId);
            }
            for (const signalId of styleSignalIds) {
                styleManager.disconnect(signalId);
            }
            if (display) {
                Gtk.StyleContext.remove_provider_for_display(display, cssProvider);
            }
            return false;
        });
    }
}
