// Unverified GNOME 50 API: GI Clutter/St modules and Shell Main module resource path.
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const CURSOR_GAP = 8;
const MONITOR_MARGIN = 12;
const FALLBACK_BOTTOM_MARGIN = 64;

const PICKER_STYLE_CLASS = 'moji-picker';
const ITEM_STYLE_CLASS = 'moji-picker-item';
const SELECTED_ITEM_STYLE_CLASS = 'moji-picker-item-selected';
const CHAR_STYLE_CLASS = 'moji-picker-char';
const INDEX_STYLE_CLASS = 'moji-picker-index';

function clamp(value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
}

function isUsableCursorRect(rect) {
    if (!rect) return false;
    return rect.x !== 0 || rect.y !== 0 || rect.width !== 0 || rect.height !== 0;
}

function containsPoint(monitor, x, y) {
    return x >= monitor.x && x < monitor.x + monitor.width && y >= monitor.y && y < monitor.y + monitor.height;
}

function findMonitorForRect(rect, monitors, primaryMonitor) {
    const centerX = rect.x + rect.width / 2;
    const centerY = rect.y + rect.height / 2;

    for (const monitor of monitors) {
        if (containsPoint(monitor, centerX, centerY)) return monitor;
    }

    return primaryMonitor ?? monitors[0] ?? null;
}

function clampToMonitor(x, y, pickerWidth, pickerHeight, monitor) {
    const minX = monitor.x + MONITOR_MARGIN;
    const maxX = Math.max(minX, monitor.x + monitor.width - pickerWidth - MONITOR_MARGIN);
    const minY = monitor.y + MONITOR_MARGIN;
    const maxY = Math.max(minY, monitor.y + monitor.height - pickerHeight - MONITOR_MARGIN);

    return {
        x: Math.round(clamp(x, minX, maxX)),
        y: Math.round(clamp(y, minY, maxY)),
    };
}

function computePickerPosition(cursorRect, pickerWidth, pickerHeight, monitors, primaryMonitor) {
    if (isUsableCursorRect(cursorRect)) {
        const monitor = findMonitorForRect(cursorRect, monitors, primaryMonitor);
        if (!monitor) return { x: 0, y: 0 };

        const rawX = cursorRect.x + cursorRect.width / 2 - pickerWidth / 2;
        const aboveY = cursorRect.y - pickerHeight - CURSOR_GAP;
        const belowY = cursorRect.y + cursorRect.height + CURSOR_GAP;
        const rawY = aboveY >= monitor.y + MONITOR_MARGIN ? aboveY : belowY;

        return clampToMonitor(rawX, rawY, pickerWidth, pickerHeight, monitor);
    }

    const fallbackMonitor = primaryMonitor ?? monitors[0] ?? null;
    if (!fallbackMonitor) return { x: 0, y: 0 };

    const rawX = fallbackMonitor.x + (fallbackMonitor.width - pickerWidth) / 2;
    const rawY = fallbackMonitor.y + fallbackMonitor.height - pickerHeight - FALLBACK_BOTTOM_MARGIN;
    return clampToMonitor(rawX, rawY, pickerWidth, pickerHeight, fallbackMonitor);
}

function createVariantItem(variant, index) {
    // Unverified GNOME 50 API: St.BoxLayout orientation property and Clutter.Orientation.VERTICAL.
    const item = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: ITEM_STYLE_CLASS,
        reactive: false,
        can_focus: false,
        track_hover: false,
    });

    // Unverified GNOME 50 API: St.Label constructor properties and Clutter.ActorAlign.CENTER.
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

    item.add_child(charLabel);
    item.add_child(indexLabel);
    return item;
}

/**
 * Non-reactive GNOME Shell accent picker overlay added as top chrome.
 * Never grabs input and never takes keyboard focus.
 */
export class AccentPicker {
    constructor() {
        this._container = null;
        this._items = [];
        this._selectedIndex = -1;
        this._destroyed = false;
    }

    /**
     * Shows numbered variants near the cursor rectangle, or at the bottom centre of the primary monitor.
     *
     * @param {readonly string[]} variants
     * @param {number} selectedIndex
     * @param {{ x: number, y: number, width: number, height: number } | null} [cursorRect]
     */
    show(variants, selectedIndex, cursorRect = null) {
        if (this._destroyed || !Array.isArray(variants) || variants.length === 0) return;

        this._ensureContainer();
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
     * Hides the picker and clears transient variant labels.
     */
    hide() {
        if (!this._container) return;
        this._container.hide();
        this._clearItems();
    }

    /**
     * Removes the picker from Shell chrome and destroys its actor.
     */
    destroy() {
        if (this._destroyed) return;
        this._destroyed = true;
        this._items = [];
        this._selectedIndex = -1;

        if (!this._container) return;
        // Unverified GNOME 50 API: Main.layoutManager.removeChrome removes an actor added via addTopChrome.
        Main.layoutManager.removeChrome(this._container);
        this._container.destroy();
        this._container = null;
    }

    _ensureContainer() {
        if (this._container) return;

        // Unverified GNOME 50 API: St.BoxLayout orientation property and Clutter.Orientation.HORIZONTAL.
        this._container = new St.BoxLayout({
            orientation: Clutter.Orientation.HORIZONTAL,
            style_class: PICKER_STYLE_CLASS,
            reactive: false,
            can_focus: false,
            track_hover: false,
            visible: false,
        });

        // Unverified GNOME 50 API: Main.layoutManager.addTopChrome with affectsInputRegion: false
        // keeps the overlay above windows without intercepting input or taking focus.
        Main.layoutManager.addTopChrome(this._container, {
            affectsInputRegion: false,
        });
    }

    _rebuildItems(variants) {
        this._clearItems();
        for (let i = 0; i < variants.length; i++) {
            const item = createVariantItem(variants[i], i);
            this._items.push(item);
            this._container.add_child(item);
        }
    }

    _clearItems() {
        this._items = [];
        this._selectedIndex = -1;
        // Unverified GNOME 50 API: Clutter.Actor.destroy_all_children clears child actors.
        this._container.destroy_all_children();
    }

    _applySelection(selectedIndex) {
        if (this._selectedIndex >= 0 && this._selectedIndex < this._items.length) {
            // Unverified GNOME 50 API: St.Widget.remove_style_class_name.
            this._items[this._selectedIndex].remove_style_class_name(SELECTED_ITEM_STYLE_CLASS);
        }

        if (selectedIndex >= 0 && selectedIndex < this._items.length) {
            this._selectedIndex = selectedIndex;
            // Unverified GNOME 50 API: St.Widget.add_style_class_name.
            this._items[selectedIndex].add_style_class_name(SELECTED_ITEM_STYLE_CLASS);
        } else {
            this._selectedIndex = -1;
        }
    }

    _positionAt(cursorRect) {
        // Unverified GNOME 50 API: Clutter.Actor.get_preferred_size returns [minW, minH, natW, natH].
        const [, , width, height] = this._container.get_preferred_size();
        // Unverified GNOME 50 API: Main.layoutManager.monitors and Main.layoutManager.primaryMonitor geometry shape.
        const { x, y } = computePickerPosition(
            cursorRect,
            width,
            height,
            Main.layoutManager.monitors,
            Main.layoutManager.primaryMonitor,
        );
        // Unverified GNOME 50 API: Clutter.Actor.set_position sets stage coordinates in pixels.
        this._container.set_position(x, y);
    }
}
