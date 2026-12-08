import type { Graphics } from "pixi.js";
import type { RenderRegistry } from "../render/registry.js";
import type { Viewport } from "../runtime/ports.js";
import type { VisualCommand } from "../runtime/visual-command.js";
import { cameraToScreen } from "../sim/camera.js";
import { physicalSizeOf } from "../sim/geometry.js";
import { toWindow } from "../sim/layout.js";
import { spotlightHoleRadius } from "../sim/spotlight.js";
import type {
	CameraState,
	EffectTarget,
	Position,
	Size,
} from "../sim/types.js";
import {
	createBakedFxSprite,
	createFxSprite,
	type FxSprite,
} from "./fx/bridge.js";
import { fxModules } from "./fx/catalog.js";
import type { FxParams } from "./fx/types.js";

export type FxCommand = Extract<VisualCommand, { op: "fx" }>;

export interface VisualView {
	readonly viewport: Viewport;
	readonly camera: CameraState;
	readonly registry: RenderRegistry;
	readonly target: EffectTarget;
	readonly spotlight: boolean;
}

export function shadeFocusPoint(view: VisualView): Position {
	const { viewport, camera, target } = view;
	if (viewport.layout.mode === "background" && view.spotlight) {
		return viewport.layout.windowCenter;
	}
	return toWindow(
		viewport.layout,
		cameraToScreen(camera, viewport.screen, target.position),
	);
}

export function fxFocusPoint(
	view: VisualView,
	width: number,
	height: number,
): number[] {
	const at = shadeFocusPoint(view);
	return [
		(at.x / view.viewport.screen.width) * width,
		(at.y / view.viewport.screen.height) * height,
	];
}

export function drawShade(
	graphics: Graphics,
	alpha: number,
	view: VisualView,
): void {
	graphics.clear();
	if (alpha <= 0) return;

	const { viewport, camera, target, registry } = view;
	graphics
		.rect(0, 0, viewport.screen.width, viewport.screen.height)
		.fill({ color: 0x000000, alpha });
	const at = shadeFocusPoint(view);
	let radius: number;
	if (viewport.layout.mode === "background" && view.spotlight) {
		radius = spotlightHoleRadius(viewport);
	} else {
		radius = Math.max(48, physicalSizeOf(target).width * camera.zoom * 0.7);
		const label = registry.labels.get(target);
		if (label) {
			const half = label.width / 2;
			const topLeft = toWindow(
				viewport.layout,
				cameraToScreen(camera, viewport.screen, {
					x: label.x - half,
					y: label.y - label.height,
				}),
			);
			const bottomRight = toWindow(
				viewport.layout,
				cameraToScreen(camera, viewport.screen, {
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
}

export function createVisualFx(
	command: FxCommand,
	screen: Size,
	params?: FxParams,
	focus?: number[],
): FxSprite {
	const module = fxModules[command.id];
	const [width, height] = module.meta.size ?? [64, 64];
	const sprite = module.meta.loop
		? createBakedFxSprite(module, { ...params, focus })
		: createFxSprite(module, { ...params, focus });
	if (command.fit === "screen") {
		sprite.sprite.scale.set(screen.width / width, screen.height / height);
	} else {
		sprite.sprite.scale.set(1);
	}
	sprite.update(0, { x: 0, y: 0 });
	return sprite;
}

export function updateVisualFx(
	sprite: FxSprite,
	command: FxCommand,
	dt: number,
	position: Position,
): void {
	sprite.update(dt, command.fit === "world" ? position : { x: 0, y: 0 });
}
