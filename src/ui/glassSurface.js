// Adapted from mirx 0.2.0 (src/ui/glassSurface.js); keep in sync by hand.
// Incorporates both adopt-glass-picker spike corrections:
// 1. Walk global.window_group and clone visible sized descendants with BindConstraint.
// 2. Account for offscreen texture padding in MojiRoundedMask.vfunc_paint_target.
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import { glassBrightness, lightGlassContrast, lightGlassVeil } from '../core/appearance.js';
import { collectBackdropActors } from '../core/backdrop.js';
import { ROUNDED_MASK_CODE, ROUNDED_MASK_DECLARATIONS } from './shaders.js';

export function getDisplayScale() {
    return St.ThemeContext.get_for_stage(global.stage)?.scale_factor ?? 1;
}

function setUniforms(effect, values) {
    effect._locations ??= new Map();
    for (const [name, value] of Object.entries(values)) {
        if (!effect._locations.has(name)) effect._locations.set(name, effect.get_uniform_location(name));
        // GIR array-length metadata hides total_count from the GJS signature.
        effect.set_uniform_float(effect._locations.get(name), value.length, value);
    }
}

const RoundedMask = GObject.registerClass(
    { GTypeName: 'MojiRoundedMask' },
    class MojiRoundedMask extends Shell.GLSLEffect {
        _radius = 0;
        _dim = 1;
        _veil = 0;
        _contrast = 1;

        vfunc_build_pipeline() {
            this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, ROUNDED_MASK_DECLARATIONS, ROUNDED_MASK_CODE, true);
        }

        setRadius(radius) {
            if (this._radius === radius) return;
            this._radius = radius;
            this.queue_repaint();
        }

        setTone(dim, veil, contrast) {
            if (this._dim === dim && this._veil === veil && this._contrast === contrast) return;
            this._dim = dim;
            this._veil = veil;
            this._contrast = contrast;
            this.queue_repaint();
        }

        vfunc_paint_target(node, paintContext) {
            const actor = this.get_actor();
            const texture = this.get_texture();
            if (actor && texture) {
                const rs = actor.get_resource_scale();
                const size = [texture.get_width(), texture.get_height()];
                setUniforms(this, {
                    textureSize: size,
                    contentOffset: [
                        size[0] - Math.ceil(actor.width + 0.75) * rs,
                        size[1] - Math.ceil(actor.height + 0.75) * rs,
                    ],
                    extent: [actor.width * rs, actor.height * rs],
                    radius: [this._radius * rs],
                    dim: [this._dim],
                    veil: [this._veil],
                    contrast: [this._contrast],
                    // The texture is drawn at a whole scale (2x at 133%) and then shrunk to the real one.
                    aa: [Math.max(1, rs / (actor.peek_stage_views()[0]?.get_scale() ?? rs))],
                });
                // Clutter samples the nearest pixel at whole display scales, which leaves a grid over the blur. Its docs ask not
                // to change this pipeline, but it is this effect's own copy, and Clutter sets the filter again on each repaint.
                this.get_pipeline()?.set_layer_filters(0, Cogl.PipelineFilter.LINEAR, Cogl.PipelineFilter.LINEAR);
            }
            super.vfunc_paint_target(node, paintContext);
        }
    },
);

function collectWindowGroupClones(box, source, area, records) {
    for (const child of collectBackdropActors(source, area)) {
        const clone = new Clutter.Clone({ source: child, reactive: false });
        const bindX = new Clutter.BindConstraint({
            source: child,
            coordinate: Clutter.BindCoordinate.X,
            offset: -area.x,
        });
        const bindY = new Clutter.BindConstraint({
            source: child,
            coordinate: Clutter.BindCoordinate.Y,
            offset: -area.y,
        });
        clone.add_constraint(bindX);
        clone.add_constraint(bindY);
        box.add_child(clone);
        records.push({ bindX, bindY });
    }
}

export const GlassSurface = GObject.registerClass(
    { GTypeName: 'MojiGlassSurface' },
    class MojiGlassSurface extends St.Widget {
        _init(child) {
            super._init({
                reactive: false,
                can_focus: false,
                track_hover: false,
            });
            this._child = child;
            this._radius = 0;
            this._unit = 1;
            this._translucency = undefined;
            this._lightGlass = false;
            this._luminance = 1;
            this._glassEnabled = true;
            this._destroyed = false;
            this._cloneConstraints = [];

            this._shadow = new St.Widget({
                style_class: 'moji-glass-shadow',
                reactive: false,
                can_focus: false,
                track_hover: false,
            });
            this._backdrop = new Clutter.Actor({
                clip_to_allocation: true,
                reactive: false,
            });
            this._mask = new RoundedMask();
            this._backdrop.add_effect(this._mask);

            this.add_child(this._shadow);
            this.add_child(this._backdrop);
            this.add_child(this._child);
            this.connect('destroy', () => {
                if (this._destroyed) return;
                this.clearBackdrop();
                this._destroyed = true;
                this._backdrop = null;
                this._mask = null;
                this._shadow = null;
                this._child = null;
            });
        }

        vfunc_get_preferred_width(forHeight) {
            return this._child.get_preferred_width(forHeight);
        }

        vfunc_get_preferred_height(forWidth) {
            return this._child.get_preferred_height(forWidth);
        }

        vfunc_allocate(box) {
            this.set_allocation(box);
            const inner = new Clutter.ActorBox({
                x1: 0,
                y1: 0,
                x2: box.get_width(),
                y2: box.get_height(),
            });
            this._shadow.allocate(inner);
            this._backdrop.allocate(inner);
            this._child.allocate(inner);
            this._mask.setRadius(Math.min(this._radius * getDisplayScale(), inner.x2 / 2, inner.y2 / 2));
            this.sync();
        }

        /**
         * @param {number} radius corner radius in logical pixels
         * @param {number} unit popup size factor, 1 at size 100
         */
        setShape(radius, unit) {
            this._radius = radius;
            this._unit = unit;
            this.queue_relayout();
            this._styleShadow();
        }

        // Fainter on light glass, where a dark halo would show; grows with the popup size.
        _styleShadow() {
            const [y, blur, alpha] = this._lightGlass ? [3, 16, 0.12] : [4, 14, 0.18];
            this._shadow.set_style(
                `border-radius: ${Math.round(this._radius)}px; ` +
                    `box-shadow: 0 ${Math.round(y * this._unit)}px ${Math.round(blur * this._unit)}px 0 rgba(0, 0, 0, ${alpha});`,
            );
        }

        setTranslucency(value) {
            this._translucency = value;
            this._applyTone();
        }

        setLightGlass(light, luminance) {
            this._lightGlass = light;
            this._luminance = luminance;
            this._styleShadow();
            this._applyTone();
        }

        // Dimming would turn light glass grey, so there translucency thins the white veil instead.
        _applyTone() {
            this._mask?.setTone(
                this._lightGlass ? 1 : glassBrightness(this._translucency),
                this._lightGlass ? lightGlassVeil(this._translucency) : 0,
                lightGlassContrast(this._luminance),
            );
        }

        setGlassEnabled(enabled) {
            this._glassEnabled = Boolean(enabled);
            if (this._glassEnabled) {
                this._shadow.show();
                this._backdrop.show();
            } else {
                this.clearBackdrop();
                this._shadow.hide();
                this._backdrop.hide();
            }
        }

        rebuildBackdrop(area) {
            this.clearBackdrop();
            if (!this._glassEnabled || !global.window_group) return;
            collectWindowGroupClones(this._backdrop, global.window_group, area, this._cloneConstraints);
        }

        clearBackdrop() {
            if (this._destroyed || !this._backdrop) return;
            this._cloneConstraints = [];
            this._backdrop.destroy_all_children();
        }

        sync() {
            if (this._cloneConstraints.length === 0) return;
            // Untransformed position: get_transformed_position() includes the picker's entry scale animation.
            for (const { bindX, bindY } of this._cloneConstraints) {
                bindX.offset = -this.x;
                bindY.offset = -this.y;
            }
        }
    },
);
