import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {
    SELECTION_STYLE_CLASSES,
    computePickerColors,
    computePickerMetrics,
    resolveSelectionStyle,
    resolveSelectionStyleClass,
} from '../core/appearance.js';
import { computePickerPosition } from '../core/placement.js';

const PICKER_STYLE_CLASS = 'moji-picker';
const BACKDROP_STYLE_CLASS = 'moji-picker-backdrop';
const DARK_STYLE_CLASS = 'moji-picker-dark';
const LIGHT_STYLE_CLASS = 'moji-picker-light';
const HIGH_CONTRAST_STYLE_CLASS = 'moji-picker-high-contrast';
const APPEARANCE_STYLE_CLASSES = [DARK_STYLE_CLASS, LIGHT_STYLE_CLASS, HIGH_CONTRAST_STYLE_CLASS];
const ITEM_STYLE_CLASS = 'moji-picker-item';
const SELECTED_ITEM_STYLE_CLASS = 'moji-picker-item-selected';
const CHAR_STYLE_CLASS = 'moji-picker-char';
const INDEX_STYLE_CLASS = 'moji-picker-index';

const BLUR_EFFECT_NAME = 'moji-picker-blur';
const BLUR_RADIUS = 16;
const BLUR_BRIGHTNESS = 1.0;

function resolveAppearance() {
    const stSettings = St.Settings.get();
    if (stSettings.high_contrast) {
        return { mode: 'high-contrast', styleClass: HIGH_CONTRAST_STYLE_CLASS, useBlur: false };
    }
    if (stSettings.color_scheme === St.SystemColorScheme.PREFER_DARK) {
        return { mode: 'dark', styleClass: DARK_STYLE_CLASS, useBlur: true };
    }
    return { mode: 'light', styleClass: LIGHT_STYLE_CLASS, useBlur: true };
}

function buildPanelStyle(metrics, colors, mode) {
    const baseStyle = `padding: ${metrics.panelPaddingPx}px; spacing: ${metrics.panelSpacingPx}px; border-radius: ${metrics.panelRadiusPx}px;`;
    if (mode === 'high-contrast') {
        return baseStyle;
    }
    return `${baseStyle} background-color: ${colors.panelBackground};`;
}

function buildItemBaseStyle(metrics) {
    return `min-width: ${metrics.itemMinWidthPx}px; padding: ${metrics.itemPaddingVPx}px ${metrics.itemPaddingHPx}px; border-radius: ${metrics.itemRadiusPx}px; spacing: ${metrics.itemSpacingPx}px;`;
}

function buildSelectedGradientStyle(baseStyle, colors) {
    const gradientStyle = `background-gradient-direction: horizontal; background-gradient-start: ${colors.gradientStart}; background-gradient-end: ${colors.gradientEnd};`;
    return baseStyle ? `${baseStyle} ${gradientStyle}` : gradientStyle;
}

function appendInlineStyle(baseStyle, extraStyle) {
    return baseStyle ? `${baseStyle} ${extraStyle}` : extraStyle;
}

function buildSystemAccentStyle(baseStyle, selectedItem, selectionAlpha) {
    if (selectionAlpha >= 1) {
        return baseStyle;
    }
    selectedItem.set_style(baseStyle);
    selectedItem.ensure_style();
    const bg = selectedItem.get_theme_node().get_background_color();
    if (bg.alpha <= 0) {
        return baseStyle;
    }
    return appendInlineStyle(
        baseStyle,
        `background-color: rgba(${bg.red}, ${bg.green}, ${bg.blue}, ${selectionAlpha});`,
    );
}

function buildSelectedItemStyle(baseStyle, selectedItem, style, colors, mode) {
    if (!colors) {
        return baseStyle;
    }
    if (style === 'moji-gradient') {
        return buildSelectedGradientStyle(baseStyle, colors);
    }
    if (mode === 'high-contrast') {
        return baseStyle;
    }
    if (style === 'monochrome') {
        return appendInlineStyle(baseStyle, `background-color: ${colors.monochromeBackground};`);
    }
    if (style === 'system-accent') {
        return buildSystemAccentStyle(baseStyle, selectedItem, colors.selectionAlpha);
    }
    return baseStyle;
}

function getScaledBlurRadius() {
    const scaleFactor = St.ThemeContext.get_for_stage(global.stage)?.scale_factor ?? 1;
    return Math.round(BLUR_RADIUS * scaleFactor);
}

function createVariantItem(variant, index, metrics) {
    const item = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: ITEM_STYLE_CLASS,
        reactive: false,
        can_focus: false,
        track_hover: false,
    });

    const charLabel = new St.Label({
        style_class: CHAR_STYLE_CLASS,
        text: variant,
        x_align: Clutter.ActorAlign.CENTER,
    });
    const indexLabel = new St.Label({
        style_class: INDEX_STYLE_CLASS,
        text: String(index + 1),
        x_align: Clutter.ActorAlign.CENTER,
    });

    if (metrics) {
        item.set_style(buildItemBaseStyle(metrics));
        charLabel.set_style(`font-size: ${metrics.charFontSizePt}pt;`);
        indexLabel.set_style(`font-size: ${metrics.indexFontSizePt}pt;`);
    }

    item.add_child(charLabel);
    item.add_child(indexLabel);
    return item;
}

/**
 * Non-reactive GNOME Shell accent picker overlay added as top chrome.
 * Never grabs input and never takes keyboard focus.
 */
export class AccentPicker {
    _container = null;
    _blurBackdrop = null;
    _panel = null;
    _items = [];
    _selectedIndex = -1;
    _destroyed = false;
    _currentMetrics = null;
    _currentColors = null;
    _currentSelectionStyle = null;
    _currentMode = null;

    /**
     * @param {{
     *   getAppearanceSettings?: (() => {
     *     selectionStyle?: string | null,
     *     scale?: number | null,
     *     opacity?: number | null,
     *   }) | null,
     *   getSelectionStyle?: (() => string | null | undefined) | null,
     * }} [options]
     */
    constructor({ getAppearanceSettings = null, getSelectionStyle = null } = {}) {
        this._getAppearanceSettings = getAppearanceSettings;
        this._getSelectionStyle = getSelectionStyle;
    }

    /**
     * Shows numbered variants near the cursor rectangle, or falls back to the focused window or primary monitor.
     *
     * @param {readonly string[]} variants
     * @param {number} selectedIndex
     * @param {{ x: number, y: number, width: number, height: number } | null} [cursorRect]
     */
    show(variants, selectedIndex, cursorRect = null) {
        if (this._destroyed || !Array.isArray(variants) || variants.length === 0) return;

        this._ensureContainer();
        this._applyAppearance();
        this._rebuildItems(variants);
        this._applySelection(selectedIndex);
        this._container.show();
        this._positionAt(cursorRect);
    }

    /**
     * Updates the highlighted variant index while the picker is open.
     *
     * @param {number} selectedIndex
     */
    move(selectedIndex) {
        if (this._destroyed || this._items.length === 0) return;
        this._applySelection(selectedIndex);
    }

    /**
     * Hides the picker, removes its blur effect, and clears transient variant labels.
     */
    hide() {
        if (!this._container) return;
        this._removeBlur();
        this._container.hide();
        this._clearItems();
    }

    /**
     * Removes the blur effect and picker from Shell chrome and destroys its actor.
     */
    destroy() {
        if (this._destroyed) return;
        this._destroyed = true;
        this._items = [];
        this._selectedIndex = -1;
        this._currentMetrics = null;
        this._currentColors = null;
        this._currentSelectionStyle = null;
        this._currentMode = null;

        if (!this._container) return;
        this._removeBlur();
        Main.layoutManager.removeChrome(this._container);
        this._container.destroy();
        this._container = null;
        this._blurBackdrop = null;
        this._panel = null;
    }

    _ensureContainer() {
        if (this._container) return;

        this._container = new St.Widget({
            layout_manager: new Clutter.BinLayout(),
            reactive: false,
            can_focus: false,
            track_hover: false,
            visible: false,
        });

        this._blurBackdrop = new St.Widget({
            style_class: BACKDROP_STYLE_CLASS,
            x_expand: true,
            y_expand: true,
            reactive: false,
            can_focus: false,
            track_hover: false,
        });

        this._panel = new St.BoxLayout({
            orientation: Clutter.Orientation.HORIZONTAL,
            style_class: PICKER_STYLE_CLASS,
            reactive: false,
            can_focus: false,
            track_hover: false,
        });

        this._container.add_child(this._blurBackdrop);
        this._container.add_child(this._panel);

        Main.layoutManager.addTopChrome(this._container);
    }

    _applyAppearance() {
        const { mode, styleClass, useBlur } = resolveAppearance();
        const { selectionStyle, scale, opacity, selectionOpacity } = this._getAppearanceSettings?.() ?? {
            selectionStyle: this._getSelectionStyle?.(),
        };
        const resolvedSelectionStyle = resolveSelectionStyle(selectionStyle);
        const selectionStyleClass = resolveSelectionStyleClass(resolvedSelectionStyle);
        const metrics = computePickerMetrics(scale);
        const colors = computePickerColors({ appearance: mode, opacity, selectionOpacity });

        this._currentMetrics = metrics;
        this._currentColors = colors;
        this._currentSelectionStyle = resolvedSelectionStyle;
        this._currentMode = mode;

        this._panel.set_style(buildPanelStyle(metrics, colors, mode));

        for (const variantClass of APPEARANCE_STYLE_CLASSES) {
            if (variantClass !== styleClass) {
                this._panel.remove_style_class_name(variantClass);
            }
        }
        this._panel.add_style_class_name(styleClass);

        for (const candidateClass of SELECTION_STYLE_CLASSES) {
            if (candidateClass !== selectionStyleClass) {
                this._panel.remove_style_class_name(candidateClass);
            }
        }
        this._panel.add_style_class_name(selectionStyleClass);

        this._removeBlur();
        if (useBlur) {
            const effect = new Shell.BlurEffect({
                mode: Shell.BlurMode.BACKGROUND,
                radius: getScaledBlurRadius(),
                brightness: BLUR_BRIGHTNESS,
            });
            this._blurBackdrop.add_effect_with_name(BLUR_EFFECT_NAME, effect);
            this._blurBackdrop.show();
        } else {
            this._blurBackdrop.hide();
        }
    }

    _removeBlur() {
        if (this._blurBackdrop?.get_effect(BLUR_EFFECT_NAME)) {
            this._blurBackdrop.remove_effect_by_name(BLUR_EFFECT_NAME);
        }
    }

    _rebuildItems(variants) {
        this._clearItems();
        for (let i = 0; i < variants.length; i++) {
            const item = createVariantItem(variants[i], i, this._currentMetrics);
            this._items.push(item);
            this._panel.add_child(item);
        }
    }

    _clearItems() {
        this._items = [];
        this._selectedIndex = -1;
        this._panel.destroy_all_children();
    }

    _applySelection(selectedIndex) {
        const baseStyle = this._currentMetrics ? buildItemBaseStyle(this._currentMetrics) : null;

        if (this._selectedIndex >= 0 && this._selectedIndex < this._items.length) {
            const previousItem = this._items[this._selectedIndex];
            previousItem.remove_style_class_name(SELECTED_ITEM_STYLE_CLASS);
            previousItem.set_style(baseStyle);
        }

        if (selectedIndex >= 0 && selectedIndex < this._items.length) {
            this._selectedIndex = selectedIndex;
            const selectedItem = this._items[selectedIndex];
            selectedItem.add_style_class_name(SELECTED_ITEM_STYLE_CLASS);
            selectedItem.set_style(
                buildSelectedItemStyle(
                    baseStyle,
                    selectedItem,
                    this._currentSelectionStyle,
                    this._currentColors,
                    this._currentMode,
                ),
            );
        } else {
            this._selectedIndex = -1;
        }
    }

    _positionAt(cursorRect) {
        const [, , width, height] = this._container.get_preferred_size();
        const { x, y } = computePickerPosition({
            cursorRect,
            focusWindowRect: global.display?.focus_window?.get_frame_rect() ?? null,
            pickerWidth: width,
            pickerHeight: height,
            monitors: Main.layoutManager.monitors,
            primaryMonitor: Main.layoutManager.primaryMonitor,
        });
        this._container.set_position(x, y);
    }
}
