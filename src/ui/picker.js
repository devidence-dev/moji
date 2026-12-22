import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {
    SELECTION_STYLE_CLASSES,
    computePickerMetrics,
    darkFillAlpha,
    highlightAlpha,
    resolvePickerButtonOpacity,
    resolvePickerTranslucency,
    resolveSelectionStyle,
    resolveSelectionStyleClass,
    lightFillAlpha,
    selectedTextIsDark,
} from '../core/appearance.js';
import { computePickerPosition, isUsableCursorRect } from '../core/placement.js';
import { GlassSurface, getDisplayScale } from './glassSurface.js';
import { DARK_FILL, LIGHT_BACKDROP_LUMINANCE, MOJI_BLUE, MOJI_CYAN, MONO_FILL, WHITE_RGB } from '../core/tokens.js';
import { sampleBackdropLuminance } from '../platform/backdropSample.js';

const PANEL_STYLE_CLASS = 'moji-glass';
const HIGH_CONTRAST_STYLE_CLASS = 'moji-picker-high-contrast';
const LIGHT_GLASS_STYLE_CLASS = 'moji-light-glass';
const ITEM_STYLE_CLASS = 'moji-picker-btn';
const SELECTED_ITEM_STYLE_CLASS = 'moji-picker-btn-selected';
const DARK_TEXT_STYLE_CLASS = 'moji-picker-btn-dark-text';
const PILL_STYLE_CLASS = 'moji-picker-pill';
const CHAR_STYLE_CLASS = 'moji-picker-char';
const INDEX_STYLE_CLASS = 'moji-picker-index';
const APPEAR_DURATION_MS = 180;
const APPEAR_START_SCALE = 0.92;
const HIDE_DURATION_MS = 120;
const PILL_SLIDE_MS = 260;
const PILL_STRETCH_MS = 90;
const PILL_SETTLE_MS = 280;
// How much wider the drop gets over a whole step, and how much height it loses for each part it widens.
const PILL_STRETCH = 0.26;
const PILL_SQUASH = 0.6;

function isHighContrast() {
    return Boolean(St.Settings.get()?.high_contrast);
}

function buildPanelStyle(metrics) {
    return (
        `padding: ${metrics.panelPaddingVPx}px ${metrics.panelPaddingHPx}px; ` +
        `border-radius: ${metrics.panelRadiusPx}px;`
    );
}

function buildItemBaseStyle(metrics, outerWidth = metrics.buttonWidthPx) {
    // St adds the two borders to the content dimensions.
    const width = Math.max(1, outerWidth - 2 * metrics.buttonBorderPx);
    const height = Math.max(1, metrics.buttonHeightPx - 2 * metrics.buttonBorderPx);
    return (
        `width: ${width}px; height: ${height}px; border-width: ${metrics.buttonBorderPx}px; ` +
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

function buildSelectedItemStyle(baseStyle, selectedItem, selectionStyle, alpha, highContrast, lightGlass, ring) {
    if (highContrast) {
        return baseStyle;
    }
    // White fills disappear on light glass, so both use a flat dark one there.
    if (lightGlass && (selectionStyle === 'glass' || selectionStyle === 'monochrome')) {
        return appendInlineStyle(baseStyle, `background-color: rgba(${DARK_FILL}, ${lightFillAlpha(alpha)});`);
    }
    if (selectionStyle === 'glass') {
        return appendInlineStyle(
            baseStyle,
            `background-color: rgba(${WHITE_RGB}, ${ring ? alpha : darkFillAlpha(alpha)});`,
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
 * Non-reactive GNOME Shell glass accent picker overlay added as top chrome.
 * Never grabs input and never takes keyboard focus.
 */
export class AccentPicker {
    _surface = null;
    _panel = null;
    _pill = null;
    _row = null;
    _items = [];
    _selectedIndex = -1;
    _destroyed = false;
    _hiding = false;
    _currentMetrics = null;
    _currentSelectionStyle = null;
    _currentHighlightAlpha = null;
    _currentHighContrast = false;
    _currentRing = false;
    _lightGlass = false;
    _toneRequest = 0;

    /**
     * @param {{
     *   getAppearanceSettings?: (() => {
     *     selectionStyle?: string | null,
     *     ring?: boolean | null,
     *     shape?: string | null,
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

        // Stopped transitions do not call onComplete, so a cancelled fade-out cannot hide a newer picker.
        this._surface?.remove_all_transitions();
        this._hiding = false;
        this._ensureContainer();
        this._applyAppearance();
        this._rebuildItems(variants);
        this._applySelection(selectedIndex);
        this._stylePill();
        this._placePill();
        this._surface.set_opacity(0);
        this._surface.set_scale(APPEAR_START_SCALE, APPEAR_START_SCALE);
        this._surface.show();
        const area = this._positionAt(cursorRect);
        // Still at opacity 0 here, so the sample holds only what is behind the picker.
        const toneReady = this._matchBackdrop(area);
        this._surface.rebuildBackdrop(area);
        // Grow from the edge nearest the cursor: bottom when above it (or no usable cursor), top when below.
        const belowCursor = isUsableCursorRect(cursorRect) && area.y >= cursorRect.y;
        this._surface.set_pivot_point(0.5, belowCursor ? 0 : 1);
        // Without the fade-in there is nothing to hide the tone change, so wait for it.
        if (St.Settings.get().enable_animations) this._appear();
        else
            toneReady
                .then((current) => {
                    if (current) this._appear();
                })
                .catch((error) => console.error('Moji: could not show the picker', error));
    }

    _appear() {
        this._surface.ease({
            opacity: 255,
            scale_x: 1,
            scale_y: 1,
            duration: APPEAR_DURATION_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    /**
     * Updates the highlighted variant index while the picker is open: the pill slides and stretches to it.
     *
     * @param {number} selectedIndex
     */
    move(selectedIndex) {
        if (this._destroyed || this._hiding || this._items.length === 0) return;
        if (selectedIndex === this._selectedIndex) return;
        this._applySelection(selectedIndex);
        this._slidePill();
    }

    /**
     * Fades the picker out, then removes its backdrop clones, and clears transient variant labels.
     */
    hide() {
        if (this._destroyed || !this._surface || this._hiding || !this._surface.visible) return;
        this._hiding = true;
        // An answer still on its way must not change a bar that is closing.
        this._toneRequest++;
        this._surface.remove_all_transitions();
        this._surface.ease({
            opacity: 0,
            duration: HIDE_DURATION_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => this._finishHide(),
        });
    }

    /**
     * Removes the backdrop clones, shadow, and picker from Shell chrome and destroys its actor.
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
        this._surface.remove_all_transitions();
        this._surface.clearBackdrop();
        // Runs the relayout still queued for the surface; left queued, Clutter would run it on the destroyed actor.
        this._surface.get_allocation_box();
        Main.layoutManager.removeChrome(this._surface);
        this._surface.destroy();
        this._surface = null;
        this._panel = null;
        this._pill = null;
        this._row = null;
    }

    _finishHide() {
        if (!this._hiding || this._destroyed || !this._surface) return;
        this._hiding = false;
        this._surface.clearBackdrop();
        this._surface.hide();
        this._clearItems();
    }

    _ensureContainer() {
        if (this._surface) return;

        this._panel = new St.Widget({
            layout_manager: new Clutter.BinLayout(),
            style_class: PANEL_STYLE_CLASS,
            reactive: false,
            can_focus: false,
            track_hover: false,
        });
        // The pill is added first so it sits behind the row of letters.
        this._pill = new St.Widget({
            style_class: PILL_STYLE_CLASS,
            // BinLayout centres a child that does not expand, whatever its alignment.
            x_expand: true,
            y_expand: true,
            x_align: Clutter.ActorAlign.START,
            y_align: Clutter.ActorAlign.START,
            reactive: false,
            can_focus: false,
            track_hover: false,
        });
        this._row = new St.BoxLayout({
            orientation: Clutter.Orientation.HORIZONTAL,
            reactive: false,
            can_focus: false,
            track_hover: false,
        });
        this._panel.add_child(this._pill);
        this._panel.add_child(this._row);

        this._surface = new GlassSurface(this._panel);
        this._surface.connect('destroy', () => {
            this._items = [];
            this._selectedIndex = -1;
            this._surface = null;
            this._panel = null;
            this._pill = null;
            this._row = null;
        });
        this._surface.hide();

        Main.layoutManager.addTopChrome(this._surface);
        // Keep 1 to 9 left to right in right-to-left sessions, so arrows and the pill offset match. A parent
        // overwrites the direction of what it is given, so this must come after adding to the chrome.
        this._surface.set_text_direction(Clutter.TextDirection.LTR);
    }

    _applyAppearance() {
        const highContrast = isHighContrast();
        const { selectionStyle, ring, shape, scale, translucency, buttonOpacity } =
            this._getAppearanceSettings?.() ?? {};
        const resolvedSelectionStyle = resolveSelectionStyle(selectionStyle);
        const selectionStyleClass = resolveSelectionStyleClass(resolvedSelectionStyle);
        const metrics = computePickerMetrics(scale, shape);
        const resolvedTranslucency = resolvePickerTranslucency(translucency);
        const resolvedButtonOpacity = resolvePickerButtonOpacity(buttonOpacity);

        this._currentMetrics = metrics;
        this._currentSelectionStyle = resolvedSelectionStyle;
        this._currentHighlightAlpha = highlightAlpha(resolvedSelectionStyle, resolvedButtonOpacity);
        this._currentHighContrast = highContrast;
        this._currentRing = Boolean(ring);

        this._panel.set_style(buildPanelStyle(metrics));
        this._row.set_style(`spacing: ${metrics.panelSpacingPx}px; padding: 0 ${metrics.pillOverhangPx}px;`);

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

        this._surface.setShape(metrics.panelRadiusPx, metrics.scale / 100);
        this._surface.setTranslucency(resolvedTranslucency);
        this._surface.setGlassEnabled(!highContrast);
    }

    // The answer arrives within the first frames of the fade-in; until then the previous tone stays.
    // Resolves to whether this request still applies (true) or was superseded or the picker was destroyed (false).
    async _matchBackdrop(area) {
        const request = ++this._toneRequest;
        if (this._currentHighContrast) {
            this._setLightGlass(false);
            return true;
        }
        let luminance = 0;
        try {
            luminance = await sampleBackdropLuminance(area);
        } catch (error) {
            console.error('Moji: could not read the backdrop, using dark glass', error);
        }
        if (request !== this._toneRequest || !this._surface) return false;
        this._setLightGlass(luminance > LIGHT_BACKDROP_LUMINANCE, luminance);
        return true;
    }

    _setLightGlass(light, luminance = 0) {
        this._surface.setLightGlass(light, luminance);
        if (this._lightGlass === light) return;
        this._lightGlass = light;
        if (light) this._panel.add_style_class_name(LIGHT_GLASS_STYLE_CLASS);
        else this._panel.remove_style_class_name(LIGHT_GLASS_STYLE_CLASS);
        this._stylePill();
        this._applySelection(this._selectedIndex);
    }

    _rebuildItems(variants) {
        this._clearItems();
        for (let i = 0; i < variants.length; i++) {
            const item = createVariantItem(variants[i], i, this._currentMetrics);
            this._items.push(item);
            this._row.add_child(item);
        }
    }

    _clearItems() {
        this._items = [];
        this._selectedIndex = -1;
        this._row?.destroy_all_children();
    }

    // The fill is set once per show(): the system accent reads the theme node, which needs the pill on stage.
    _stylePill() {
        const border = this._currentMetrics.buttonBorderPx;
        const pillWidth = this._currentMetrics.buttonWidthPx + 2 * this._currentMetrics.pillOverhangPx;
        const ring = this._currentHighContrast || (this._currentRing && !this._lightGlass);
        // Without the ring, padding takes the border's place: St leaves a gap under a transparent one.
        const baseStyle =
            buildItemBaseStyle(this._currentMetrics, pillWidth) +
            (ring ? '' : ` border-width: 0; padding: ${border}px;`);
        this._pill.set_style(
            buildSelectedItemStyle(
                baseStyle,
                this._pill,
                this._currentSelectionStyle,
                this._currentHighlightAlpha,
                this._currentHighContrast,
                this._lightGlass,
                this._currentRing,
            ),
        );
        this._pill.set_pivot_point(0.5, 0.5);
    }

    _pillOffset(index) {
        const step = this._currentMetrics.buttonWidthPx + this._currentMetrics.panelSpacingPx;
        return index * step * getDisplayScale();
    }

    _placePill() {
        this._pill.remove_all_transitions();
        this._pill.set_scale(1, 1);
        this._pill.translation_x = this._pillOffset(this._selectedIndex);
    }

    // A drop: the body slides in one go while its shape stretches, then settles with a small wobble.
    // A shorter way left stretches it less, so quick back-and-forth presses never push it out of the bar.
    // Replacing a running ease does not run its onComplete, so a move during the drop continues without a jump.
    _slidePill() {
        const pill = this._pill;
        const goal = this._pillOffset(this._selectedIndex);
        const stretch = PILL_STRETCH * Math.min(1, Math.abs(goal - pill.translation_x) / this._pillOffset(1));
        pill.ease({
            translation_x: goal,
            duration: PILL_SLIDE_MS,
            mode: Clutter.AnimationMode.EASE_OUT_CUBIC,
        });
        pill.ease({
            scale_x: 1 + stretch,
            scale_y: 1 - PILL_SQUASH * stretch,
            duration: PILL_STRETCH_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () =>
                pill.ease({
                    scale_x: 1,
                    scale_y: 1,
                    duration: PILL_SETTLE_MS,
                    mode: Clutter.AnimationMode.EASE_OUT_BACK,
                }),
        });
    }

    _applySelection(selectedIndex) {
        if (this._selectedIndex >= 0 && this._selectedIndex < this._items.length) {
            const previousItem = this._items[this._selectedIndex];
            previousItem.remove_style_class_name(SELECTED_ITEM_STYLE_CLASS);
            previousItem.remove_style_class_name(DARK_TEXT_STYLE_CLASS);
        }

        if (selectedIndex >= 0 && selectedIndex < this._items.length) {
            this._selectedIndex = selectedIndex;
            const selectedItem = this._items[selectedIndex];
            selectedItem.add_style_class_name(SELECTED_ITEM_STYLE_CLASS);
            if (
                !this._currentHighContrast &&
                selectedTextIsDark(this._currentSelectionStyle, this._currentHighlightAlpha, this._lightGlass)
            ) {
                selectedItem.add_style_class_name(DARK_TEXT_STYLE_CLASS);
            }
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
        return { x: pos.x, y: pos.y, width, height };
    }
}
