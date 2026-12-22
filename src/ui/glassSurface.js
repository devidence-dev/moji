// Adapted from mirx 0.2.0 (src/ui/glassSurface.js); keep in sync by hand.
// Incorporates both adopt-glass-picker spike corrections:
// 1. Walk global.window_group and clone visible sized descendants with BindConstraint.
// 2. Account for offscreen texture padding in MojiRoundedMask.vfunc_paint_target.
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import { glassBrightness } from '../core/appearance.js';
import { collectBackdropActors } from '../core/backdrop.js';
import { ROUNDED_MASK_CODE, ROUNDED_MASK_DECLARATIONS } from './shaders.js';
import { BLUR_RADIUS, CORNER_RADIUS } from '../core/tokens.js';

const BLUR_EFFECT_NAME = 'moji-glass-blur';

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
        _radius = CORNER_RADIUS;
        _dim = 1;

        vfunc_build_pipeline() {
            this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, ROUNDED_MASK_DECLARATIONS, ROUNDED_MASK_CODE, true);
        }

        setRadius(radius) {
            if (this._radius === radius) return;
            this._radius = radius;
            this.queue_repaint();
        }

        setDim(dim) {
            if (this._dim === dim) return;
            this._dim = dim;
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
                    px: [rs * getDisplayScale()],
                    dim: [this._dim],
                    // The texture is drawn at a whole scale (2x at 133%) and then shrunk to the real one.
                    aa: [Math.max(1, rs / (actor.peek_stage_views()[0]?.get_scale() ?? rs))],
                });
            }
            super.vfunc_paint_target(node, paintContext);
        }
    },
);

const RoundedClip = GObject.registerClass(
    { GTypeName: 'MojiRoundedClip' },
    class MojiRoundedClip extends Clutter.Actor {
        _init(child, pad, radius) {
            super._init({
                clip_to_allocation: true,
                reactive: false,
            });
            this._child = child;
            this._pad = pad;
            this._radius = radius;
            this._mask = new RoundedMask();
            this._mask.setRadius(radius);
            this.add_child(child);
            this.add_effect(this._mask);
        }

        setGeometry(pad, radius) {
            this._pad = pad;
            this._radius = radius;
            this.queue_relayout();
        }

        vfunc_allocate(box) {
            this.set_allocation(box);
            const w = box.get_width();
            const h = box.get_height();
            this._child.allocate(
                new Clutter.ActorBox({
                    x1: -this._pad,
                    y1: -this._pad,
                    x2: w + this._pad,
                    y2: h + this._pad,
                }),
            );
            this._mask.setRadius(Math.min(this._radius, w / 2, h / 2));
        }

        setDim(dim) {
            this._mask.setDim(dim);
        }
    },
);

function collectWindowGroupClones(box, source, dx, dy, records) {
    for (const child of collectBackdropActors(source)) {
        const clone = new Clutter.Clone({ source: child, reactive: false });
        const bindX = new Clutter.BindConstraint({
            source: child,
            coordinate: Clutter.BindCoordinate.X,
            offset: dx,
        });
        const bindY = new Clutter.BindConstraint({
            source: child,
            coordinate: Clutter.BindCoordinate.Y,
            offset: dy,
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
            const displayScale = getDisplayScale();
            this._child = child;
            this._pad = Math.round(BLUR_RADIUS * displayScale * 2);
            this._radius = CORNER_RADIUS;
            this._translucency = undefined;
            this._glassEnabled = true;
            this._destroyed = false;
            this._cloneConstraints = [];

            this._shadow = new St.Widget({
                style_class: 'moji-glass-shadow',
                reactive: false,
                can_focus: false,
                track_hover: false,
            });
            this._blurBox = new Clutter.Actor({
                clip_to_allocation: true,
                reactive: false,
            });
            this._blur = null;
            this._clip = new RoundedClip(this._blurBox, this._pad, this._radius * displayScale);

            this.add_child(this._shadow);
            this.add_child(this._clip);
            this.add_child(this._child);
            this.connect('destroy', () => {
                if (this._destroyed) return;
                this.clearBackdrop();
                this._destroyed = true;
                this._blurBox = null;
                this._clip = null;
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
            this._clip.allocate(inner);
            this._child.allocate(inner);
            this.sync();
        }

        setCornerRadius(radius) {
            this._radius = radius;
            const displayScale = getDisplayScale();
            this._pad = Math.round(BLUR_RADIUS * displayScale * 2);
            this._clip.setGeometry(this._pad, this._radius * displayScale);
            if (this._blur) {
                this._blur.radius = Math.round(BLUR_RADIUS * displayScale);
            }
            this._shadow.set_style(`border-radius: ${Math.round(radius)}px;`);
        }

        setTranslucency(value) {
            this._translucency = value;
            this._applyBrightness();
        }

        // The blur dims the backdrop by brightness; the mask divides it back out, so both use one value.
        _applyBrightness() {
            const brightness = glassBrightness(this._translucency);
            this._clip?.setDim(brightness);
            if (this._blur) this._blur.brightness = brightness;
        }

        setGlassEnabled(enabled) {
            this._glassEnabled = Boolean(enabled);
            if (this._glassEnabled) {
                this._shadow.show();
                this._clip.show();
            } else {
                this.clearBackdrop();
                this._shadow.hide();
                this._clip.hide();
            }
        }

        rebuildBackdrop(originX = 0, originY = 0) {
            this.clearBackdrop();
            if (!this._glassEnabled) return;
            const displayScale = getDisplayScale();
            this._pad = Math.round(BLUR_RADIUS * displayScale * 2);
            this._clip.setGeometry(this._pad, this._radius * displayScale);

            const dx = this._pad - originX;
            const dy = this._pad - originY;
            if (global.window_group) {
                collectWindowGroupClones(this._blurBox, global.window_group, dx, dy, this._cloneConstraints);
            }
            this._ensureBlur();
        }

        clearBackdrop() {
            if (this._destroyed || !this._blurBox) return;
            if (this._blurBox.get_effect(BLUR_EFFECT_NAME)) {
                this._blurBox.remove_effect_by_name(BLUR_EFFECT_NAME);
            }
            this._blur = null;
            this._cloneConstraints = [];
            this._blurBox.destroy_all_children();
        }

        sync() {
            if (this._cloneConstraints.length === 0) return;
            // Untransformed position: get_transformed_position() includes the picker's entry scale animation.
            for (const { bindX, bindY } of this._cloneConstraints) {
                bindX.offset = this._pad - this.x;
                bindY.offset = this._pad - this.y;
            }
        }

        _ensureBlur() {
            this._applyBrightness();
            if (this._blur) return;
            const displayScale = getDisplayScale();
            this._blur = new Shell.BlurEffect({
                mode: Shell.BlurMode.ACTOR,
                radius: Math.round(BLUR_RADIUS * displayScale),
                brightness: glassBrightness(this._translucency),
            });
            this._blurBox.add_effect_with_name(BLUR_EFFECT_NAME, this._blur);
        }
    },
);
