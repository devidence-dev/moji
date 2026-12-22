/**
 * Collects visible actors with non-zero size that touch an area, from a scene-graph root,
 * recursing into visible 0x0 container groups (such as global.window_group).
 *
 * @param {{ get_children(): Iterable<any> } | null | undefined} source
 * @param {{ x: number, y: number, width: number, height: number }} area
 * @param {any[]} [result]
 * @returns {any[]}
 */
export function collectBackdropActors(source, area, result = []) {
    if (!source) return result;
    for (const child of source.get_children()) {
        if (!child.visible) continue;
        if (child.width === 0 || child.height === 0) {
            collectBackdropActors(child, area, result);
            continue;
        }
        const touches =
            child.x < area.x + area.width &&
            child.x + child.width > area.x &&
            child.y < area.y + area.height &&
            child.y + child.height > area.y;
        if (touches) result.push(child);
    }
    return result;
}

/**
 * Mean luminance (0..1) of 8-bit RGB or RGBA pixels, with the same weights as the glass shader.
 *
 * @param {Uint8Array} pixels
 * @param {number} width
 * @param {number} height
 * @param {number} rowstride bytes per row, padding included
 * @param {number} channels bytes per pixel
 * @returns {number}
 */
export function meanLuminance(pixels, width, height, rowstride, channels) {
    let sum = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = y * rowstride + x * channels;
            sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
        }
    }
    return sum / (255 * width * height);
}
