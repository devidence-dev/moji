/**
 * Collects visible actors with non-zero size from a scene-graph root,
 * recursing into visible 0x0 container groups (such as global.window_group).
 *
 * @param {{ get_children(): Iterable<any> } | null | undefined} source
 * @param {any[]} [result]
 * @returns {any[]}
 */
export function collectBackdropActors(source, result = []) {
    if (!source) return result;
    for (const child of source.get_children()) {
        if (!child.visible) continue;
        if (child.width === 0 || child.height === 0) {
            collectBackdropActors(child, result);
            continue;
        }
        result.push(child);
    }
    return result;
}
