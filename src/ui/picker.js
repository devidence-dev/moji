import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {
    SELECTION_STYLE_CLASSES,
    computePickerMetrics,
    highlightAlpha,
    resolvePickerButtonOpacity,
    resolvePickerTranslucency,
    resolveSelectionStyle,
    resolveSelectionStyleClass,
    selectedTextIsDark,
} from '../core/appearance.js';
import { computePickerPosition } from '../core/placement.js';
import { GlassSurface } from './glassSurface.js';
import { GLASS_HIGHLIGHT, MOJI_BLUE, MOJI_CYAN, MONO_FILL, SELECTED_BORDER_PX, WHITE_RGB } from '../core/tokens.js';

const PANEL_STYLE_CLASS = 'moji-glass';
const HIGH_CONTRAST_STYLE_CLASS = 'moji-picker-high-contrast';
const ITEM_STYLE_CLASS = 'moji-picker-btn';
const SELECTED_ITEM_STYLE_CLASS = 'moji-picker-btn-selected';
const DARK_TEXT_STYLE_CLASS = 'moji-picker-btn-dark-text';
const CHAR_STYLE_CLASS = 'moji-picker-char';
const INDEX_STYLE_CLASS = 'moji-picker-index';

function isHighContrast() {
    return Boolean(St.Settings.get()?.high_contrast);
}

function buildPanelStyle(metrics) {
    return (
        `padding: ${metrics.panelPaddingVPx}px ${metrics.panelPaddingHPx}px; ` +
        `spacing: ${metrics.panelSpacingPx}px; ` +
        `border-radius: ${metrics.panelRadiusPx}px;`
    );
}

function buildItemBaseStyle(metrics) {
    // St adds the two borders to the content dimensions.
    const width = Math.max(1, metrics.buttonWidthPx - 2 * SELECTED_BORDER_PX);
    const height = Math.max(1, metrics.buttonHeightPx - 2 * SELECTED_BORDER_PX);
    return (
        `width: ${width}px; height: ${height}px; ` +
        `border-radius: ${metrics.buttonRadiusPx}px; spacing: ${metrics.itemSpacingPx}px;`
    );
}

function appendInlineStyle(baseStyle, extraStyle) {
    return baseStyle ? `${baseStyle} ${extraStyle}` : extraStyle;
}

function buildSystemAccentStyle(baseStyle, selectedItem, alpha) {
    selectedItem.set_style(baseStyle);
    selectedItem.ensure_style();
    const bg = selectedItem.get_theme_node().get_background_color();
    if (bg.alpha <= 0) {
        return baseStyle;
    }
    return appendInlineStyle(baseStyle, `background-color: rgba(${bg.red}, ${bg.green}, ${bg.blue}, ${alpha});`);
}

function buildSelectedItemStyle(baseStyle, selectedItem, selectionStyle, alpha, highContrast) {
    if (highContrast) {
        return baseStyle;
    }
    if (selectionStyle === 'glass') {
        return appendInlineStyle(
            baseStyle,
            'background-gradient-direction: vertical; ' +
                `background-gradient-start: rgba(${WHITE_RGB}, ${alpha * GLASS_HIGHLIGHT.top}); ` +
                `background-gradient-end: rgba(${WHITE_RGB}, ${alpha * GLASS_HIGHLIGHT.bottom});`,
        );
    }
    if (selectionStyle === 'moji-gradient') {
        return appendInlineStyle(
            baseStyle,
            'background-gradient-direction: horizontal; ' +
                `background-gradient-start: rgba(${MOJI_CYAN}, ${alpha}); ` +
                `background-gradient-end: rgba(${MOJI_BLUE}, ${alpha});`,
        );
    }
    if (selectionStyle === 'monochrome') {
        return appendInlineStyle(baseStyle, `background-color: rgba(${MONO_FILL}, ${alpha});`);
    }
    if (selectionStyle === 'system-accent') {
        return buildSystemAccentStyle(baseStyle, selectedItem, alpha);
    }
    return baseStyle;
}

function createVariantItem(variant, index, metrics) {
    const item = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: ITEM_STYLE_CLASS,
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
        reactive: false,
        can_focus: false,
        track_hover: false,
    });

    const charLabel = new St.Label({
        style_class: CHAR_STYLE_CLASS,
        text: variant,
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.END,
        y_expand: true,
        reactive: false,
        can_focus: false,
    });
    const indexLabel = new St.Label({
        style_class: INDEX_STYLE_CLASS,
        text: String(index + 1),
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.START,
        y_expand: true,
        reactive: false,
        can_focus: false,
    });

    if (metrics) {
        item.set_style(buildItemBaseStyle(metrics));
        charLabel.set_style(`font-size: ${metrics.charFontSizePx}px;`);
        indexLabel.set_style(`font-size: ${metrics.indexFontSizePx}px;`);
    }

    item.add_child(charLabel);
    item.add_child(indexLabel);
    return item;
}

/**
 * Non-reactive GNOME Shell dark-glass accent picker overlay added as top chrome.
 * Never grabs input and never takes keyboard focus.
 */
export class AccentPicker {
    _surface = null;
    _panel = null;
    _items = [];
    _selectedIndex = -1;
    _destroyed = false;
    _currentMetrics = null;
    _currentSelectionStyle = null;
    _currentHighlightAlpha = null;
    _currentHighContrast = false;

    /**
     * @param {{
     *   getAppearanceSettings?: (() => {
     *     selectionStyle?: string | null,
     *     scale?: number | null,
     *     translucency?: number | null,
     *     buttonOpacity?: number | null,
     *   }) | null,
     * }} [options]
     */
    constructor({ getAppearanceSettings = null } = {}) {
        this._getAppearanceSettings = getAppearanceSettings;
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
        this._surface.show();
        const { x, y } = this._positionAt(cursorRect);
        this._surface.rebuildBackdrop(x, y);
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
     * Hides the picker, removes its blur effect and clones, and clears transient variant labels.
     */
    hide() {
        if (this._destroyed || !this._surface) return;
        this._surface.clearBackdrop();
        this._surface.hide();
        this._clearItems();
    }

    /**
     * Removes the blur effect, clones, shadow, and picker from Shell chrome and destroys its actor.
     */
    destroy() {
        if (this._destroyed) return;
        this._destroyed = true;
        this._items = [];
        this._selectedIndex = -1;
        this._currentMetrics = null;
        this._currentSelectionStyle = null;
        this._currentHighlightAlpha = null;
        this._currentHighContrast = false;

        if (!this._surface) return;
        this._surface.clearBackdrop();
        Main.layoutManager.removeChrome(this._surface);
        this._surface.destroy();
        this._surface = null;
        this._panel = null;
    }

    _ensureContainer() {
        if (this._surface) return;

        this._panel = new St.BoxLayout({
            orientation: Clutter.Orientation.HORIZONTAL,
            style_class: PANEL_STYLE_CLASS,
            reactive: false,
            can_focus: false,
            track_hover: false,
        });

        this._surface = new GlassSurface(this._panel);
        this._surface.connect('destroy', () => {
            this._items = [];
            this._selectedIndex = -1;
            this._surface = null;
            this._panel = null;
        });
        this._surface.hide();

        Main.layoutManager.addTopChrome(this._surface);
    }

    _applyAppearance() {
        const highContrast = isHighContrast();
        const { selectionStyle, scale, translucency, buttonOpacity } = this._getAppearanceSettings?.() ?? {};
        const resolvedSelectionStyle = resolveSelectionStyle(selectionStyle);
        const selectionStyleClass = resolveSelectionStyleClass(resolvedSelectionStyle);
        const metrics = computePickerMetrics(scale);
        const resolvedTranslucency = resolvePickerTranslucency(translucency);
        const resolvedButtonOpacity = resolvePickerButtonOpacity(buttonOpacity);

        this._currentMetrics = metrics;
        this._currentSelectionStyle = resolvedSelectionStyle;
        this._currentHighlightAlpha = highlightAlpha(resolvedSelectionStyle, resolvedButtonOpacity);
        this._currentHighContrast = highContrast;

        this._panel.set_style(buildPanelStyle(metrics));

        if (highContrast) {
            this._panel.add_style_class_name(HIGH_CONTRAST_STYLE_CLASS);
        } else {
            this._panel.remove_style_class_name(HIGH_CONTRAST_STYLE_CLASS);
        }

        for (const candidateClass of SELECTION_STYLE_CLASSES) {
            if (candidateClass !== selectionStyleClass) {
                this._panel.remove_style_class_name(candidateClass);
            }
        }
        this._panel.add_style_class_name(selectionStyleClass);

        this._surface.setCornerRadius(metrics.panelRadiusPx);
        this._surface.setTranslucency(resolvedTranslucency);
        this._surface.setGlassEnabled(!highContrast);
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
        this._panel?.destroy_all_children();
    }

    _applySelection(selectedIndex) {
        const baseStyle = this._currentMetrics ? buildItemBaseStyle(this._currentMetrics) : null;

        if (this._selectedIndex >= 0 && this._selectedIndex < this._items.length) {
            const previousItem = this._items[this._selectedIndex];
            previousItem.remove_style_class_name(SELECTED_ITEM_STYLE_CLASS);
            previousItem.remove_style_class_name(DARK_TEXT_STYLE_CLASS);
            previousItem.set_style(baseStyle);
        }

        if (selectedIndex >= 0 && selectedIndex < this._items.length) {
            this._selectedIndex = selectedIndex;
            const selectedItem = this._items[selectedIndex];
            selectedItem.add_style_class_name(SELECTED_ITEM_STYLE_CLASS);
            if (
                !this._currentHighContrast &&
                selectedTextIsDark(this._currentSelectionStyle, this._currentHighlightAlpha)
            ) {
                selectedItem.add_style_class_name(DARK_TEXT_STYLE_CLASS);
            }
            selectedItem.set_style(
                buildSelectedItemStyle(
                    baseStyle,
                    selectedItem,
                    this._currentSelectionStyle,
                    this._currentHighlightAlpha,
                    this._currentHighContrast,
                ),
            );
        } else {
            this._selectedIndex = -1;
        }
    }

    _positionAt(cursorRect) {
        const [, , width, height] = this._surface.get_preferred_size();
        const pos = computePickerPosition({
            cursorRect,
            focusWindowRect: global.display?.focus_window?.get_frame_rect() ?? null,
            pickerWidth: width,
            pickerHeight: height,
            monitors: Main.layoutManager.monitors,
            primaryMonitor: Main.layoutManager.primaryMonitor,
        });
        this._surface.set_position(pos.x, pos.y);
        return pos;
    }
}
