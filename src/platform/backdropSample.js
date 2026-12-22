import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Mtk from 'gi://Mtk';
import Shell from 'gi://Shell';
import { meanLuminance } from '../core/backdrop.js';

// Only the average is needed, so a tenth of the size is plenty.
const SAMPLE_SCALE = 0.1;

/**
 * Mean luminance (0..1) of what the stage shows inside a rectangle right now, before this call returns to the main loop.
 * Pixels stay in memory and are discarded after averaging.
 *
 * @param {{ x: number, y: number, width: number, height: number }} rect
 * @returns {Promise<number>}
 */
export async function sampleBackdropLuminance({ x, y, width, height }) {
    const content = global.stage.paint_to_content(
        Mtk.Rectangle.new(Math.round(x), Math.round(y), Math.ceil(width), Math.ceil(height)),
        SAMPLE_SCALE,
        null,
        Clutter.PaintFlag.NO_CURSORS,
    );
    const stream = Gio.MemoryOutputStream.new_resizable();
    // The Shell has no direct texture readback for extensions; this one also returns the pixels as a pixbuf.
    const pixbuf = await new Promise((resolve, reject) => {
        Shell.Screenshot.composite_to_stream(
            content.get_texture(),
            0,
            0,
            -1,
            -1,
            1,
            null,
            0,
            0,
            1,
            stream,
            (_source, result) => {
                try {
                    resolve(Shell.Screenshot.composite_to_stream_finish(result));
                } catch (error) {
                    reject(error);
                }
            },
        );
    });
    return meanLuminance(
        pixbuf.get_pixels(),
        pixbuf.get_width(),
        pixbuf.get_height(),
        pixbuf.get_rowstride(),
        pixbuf.get_n_channels(),
    );
}
