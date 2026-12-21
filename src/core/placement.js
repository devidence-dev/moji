const CURSOR_GAP = 8;
const MONITOR_MARGIN = 12;
const FALLBACK_BOTTOM_MARGIN = 64;
const WINDOW_FALLBACK_BOTTOM_MARGIN = 48;

function clamp(value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
}

function hasFiniteRectFields(rect) {
    return (
        rect !== null &&
        typeof rect === 'object' &&
        Number.isFinite(rect.x) &&
        Number.isFinite(rect.y) &&
        Number.isFinite(rect.width) &&
        Number.isFinite(rect.height)
    );
}

function isValidWindowRect(rect) {
    return hasFiniteRectFields(rect) && rect.width > 0 && rect.height > 0;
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

function placeNearCursor(cursorRect, pickerWidth, pickerHeight, monitors, primaryMonitor) {
    const monitor = findMonitorForRect(cursorRect, monitors, primaryMonitor);
    if (!monitor) return { x: 0, y: 0 };

    const rawX = cursorRect.x + cursorRect.width / 2 - pickerWidth / 2;
    const aboveY = cursorRect.y - pickerHeight - CURSOR_GAP;
    const belowY = cursorRect.y + cursorRect.height + CURSOR_GAP;
    const rawY = aboveY >= monitor.y + MONITOR_MARGIN ? aboveY : belowY;

    return clampToMonitor(rawX, rawY, pickerWidth, pickerHeight, monitor);
}

function placeInWindow(focusWindowRect, pickerWidth, pickerHeight, monitors, primaryMonitor) {
    const monitor = findMonitorForRect(focusWindowRect, monitors, primaryMonitor);
    if (!monitor) return { x: 0, y: 0 };

    const rawX = focusWindowRect.x + (focusWindowRect.width - pickerWidth) / 2;
    const preferredY = focusWindowRect.y + focusWindowRect.height - pickerHeight - WINDOW_FALLBACK_BOTTOM_MARGIN;
    const minWindowY = focusWindowRect.y;
    const maxWindowY = Math.max(minWindowY, focusWindowRect.y + focusWindowRect.height - pickerHeight);
    const rawY = clamp(preferredY, minWindowY, maxWindowY);

    return clampToMonitor(rawX, rawY, pickerWidth, pickerHeight, monitor);
}

/**
 * Checks whether a reported cursor rectangle is usable for anchoring the picker.
 * Rejects non-finite, negative and empty 0x0 placeholders (even at non-zero origins),
 * while keeping zero-width carets with positive height used by GTK4 and Firefox.
 *
 * @param {{ x: number, y: number, width: number, height: number } | null | undefined} rect
 * @returns {boolean}
 */
export function isUsableCursorRect(rect) {
    if (!hasFiniteRectFields(rect)) return false;
    if (rect.width < 0 || rect.height < 0) return false;
    if (rect.width === 0 && rect.height === 0) return false;

    return true;
}

/**
 * Computes the rounded stage position for the picker using a three-tier strategy:
 * 1. Above (or below when near the top edge) a usable cursor rectangle.
 * 2. Near the bottom centre of the focused window.
 * 3. Near the bottom centre of the primary monitor (or first available monitor).
 *
 * Returns `{ x: 0, y: 0 }` when no monitors are available.
 *
 * @param {{
 *   cursorRect?: { x: number, y: number, width: number, height: number } | null,
 *   focusWindowRect?: { x: number, y: number, width: number, height: number } | null,
 *   pickerWidth: number,
 *   pickerHeight: number,
 *   monitors: readonly { x: number, y: number, width: number, height: number }[],
 *   primaryMonitor?: { x: number, y: number, width: number, height: number } | null,
 * }} options
 * @returns {{ x: number, y: number }}
 */
export function computePickerPosition({
    cursorRect = null,
    focusWindowRect = null,
    pickerWidth,
    pickerHeight,
    monitors = [],
    primaryMonitor = null,
}) {
    const monitorList = Array.isArray(monitors) ? monitors : [];

    if (isUsableCursorRect(cursorRect)) {
        return placeNearCursor(cursorRect, pickerWidth, pickerHeight, monitorList, primaryMonitor);
    }

    if (isValidWindowRect(focusWindowRect)) {
        return placeInWindow(focusWindowRect, pickerWidth, pickerHeight, monitorList, primaryMonitor);
    }

    const fallbackMonitor = primaryMonitor ?? monitorList[0] ?? null;
    if (!fallbackMonitor) return { x: 0, y: 0 };

    const rawX = fallbackMonitor.x + (fallbackMonitor.width - pickerWidth) / 2;
    const rawY = fallbackMonitor.y + fallbackMonitor.height - pickerHeight - FALLBACK_BOTTOM_MARGIN;
    return clampToMonitor(rawX, rawY, pickerWidth, pickerHeight, fallbackMonitor);
}
