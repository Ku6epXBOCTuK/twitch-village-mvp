import { Graphics } from "pixi.js";
import { cameraToScreen } from "../camera.js";
import {
	createBakedFxSprite,
	createFxSprite,
	type FxSprite,
} from "../fx/bridge.js";
import { type FxId, fxModules } from "../fx/catalog.js";
import { physicalSizeOf } from "../geometry.js";
import { toWindow } from "../layout.js";
import type { EffectContext } from "../render-context.js";
import { spotlightHoleRadius } from "../spotlight.js";
import type { Position } from "../types.js";
import { type Tween, tweenNumber } from "./tween.js";
import type { EffectActionFactory, EffectRuntime } from "./types.js";

const SHADE_CHANNEL = "shade.alpha";

function targetPosition(runtime: EffectRuntime) {
	return runtime.target.position;
}

function isSpotlighted(ctx: EffectContext): boolean {
	return ctx.layout.mode === "background" && Boolean(ctx.camera.camera.focus);
}

function focusPoint(runtime: EffectRuntime): Position {
	const ctx = runtime.ctx;
	if (isSpotlighted(ctx)) return ctx.layout.windowCenter;
	return toWindow(
		ctx.layout,
		cameraToScreen(runtime.camera, ctx.screen, targetPosition(runtime)),
	);
}

function frameFocus(
	runtime: EffectRuntime,
	width: number,
	height: number,
): number[] {
	const at = focusPoint(runtime);
	return [
		(at.x / runtime.ctx.screen.width) * width,
		(at.y / runtime.ctx.screen.height) * height,
	];
}

export function requestFocus(): EffectActionFactory {
	return () => ({
		enter(runtime) {
			runtime.ctx.world.add({ focusRequest: { target: runtime.target } });
		},
	});
}

export function shadeBackground(
	alpha: number,
	duration: number,
): EffectActionFactory {
	return () => {
		let tween: Tween<number> | undefined;

		return {
			enter(runtime) {
				let graphics = runtime.resources.get(SHADE_CHANNEL) as
					| Graphics
					| undefined;
				if (!graphics) {
					graphics = new Graphics();
					runtime.resources.set(SHADE_CHANNEL, graphics);
					runtime.layer.addChild(graphics);
				}
				const from = runtime.channels.get(SHADE_CHANNEL) ?? 0;
				tween = tweenNumber(from, alpha, duration);
			},
			update(dt, runtime) {
				const graphics = runtime.resources.get(SHADE_CHANNEL) as
					| Graphics
					| undefined;
				if (!graphics || !tween) return;
				const value = tween.update(dt);
				runtime.channels.set(SHADE_CHANNEL, value);
				graphics.clear();
				if (value <= 0) return;
				graphics
					.rect(0, 0, runtime.ctx.screen.width, runtime.ctx.screen.height)
					.fill({ color: 0x000000, alpha: value });
				const at = focusPoint(runtime);
				let radius: number;
				if (isSpotlighted(runtime.ctx)) {
					radius = spotlightHoleRadius(runtime.ctx.layout);
				} else {
					radius = Math.max(
						48,
						physicalSizeOf(runtime.target).width * runtime.camera.zoom * 0.7,
					);
					const label = runtime.ctx.registry.labels.get(runtime.target);
					if (label) {
						const half = label.width / 2;
						const topLeft = toWindow(
							runtime.ctx.layout,
							cameraToScreen(runtime.camera, runtime.ctx.screen, {
								x: label.x - half,
								y: label.y - label.height,
							}),
						);
						const bottomRight = toWindow(
							runtime.ctx.layout,
							cameraToScreen(runtime.camera, runtime.ctx.screen, {
								x: label.x + half,
								y: label.y,
							}),
						);
						const dx = Math.max(
							Math.abs(topLeft.x - at.x),
							Math.abs(bottomRight.x - at.x),
						);
						const dy = Math.max(
							Math.abs(topLeft.y - at.y),
							Math.abs(bottomRight.y - at.y),
						);
						radius = Math.max(radius, Math.hypot(dx, dy) + 4);
					}
				}
				// NOTE: Pixi hands every cut() path to earcut as a separate hole ring; intersecting
				// rings break triangulation, so the label is covered by enlarging the single
				// circle hole instead of cutting a second rectangle.
				graphics.circle(at.x, at.y, radius).cut();
			},
			exit() {
				tween = undefined;
			},
		};
	};
}

export function playPixelfx(options: {
	fx: FxId;
	seed?: number;
	fit?: "screen" | "world";
	focusOnTarget?: boolean;
}): EffectActionFactory & { readonly fx: FxId } {
	const factory: EffectActionFactory = () => {
		const module = fxModules[options.fx];
		const [width, height] = module.meta.size ?? [64, 64];
		let instance: FxSprite | undefined;

		return {
			enter(runtime) {
				const focus = options.focusOnTarget
					? frameFocus(runtime, width, height)
					: runtime.params?.focus;
				const params = {
					...runtime.params,
					seed: options.seed ?? runtime.params?.seed,
					focus,
				};
				instance = module.meta.loop
					? createBakedFxSprite(module, params)
					: createFxSprite(module, params);
				runtime.layer.addChild(instance.sprite);
			},
			update(dt, runtime) {
				if (!instance) return;
				if (options.fit === "world") {
					instance.sprite.scale.set(1);
					instance.update(dt, targetPosition(runtime));
					return;
				}
				instance.sprite.scale.set(
					runtime.ctx.screen.width / width,
					runtime.ctx.screen.height / height,
				);
				instance.update(dt, { x: 0, y: 0 });
			},
			exit() {
				instance?.destroy();
				instance = undefined;
			},
		};
	};
	return Object.assign(factory, { fx: options.fx });
}
