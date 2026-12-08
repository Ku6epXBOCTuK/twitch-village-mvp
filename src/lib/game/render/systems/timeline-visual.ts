import { Container, Graphics } from "pixi.js";
import {
	createVisualFx,
	drawShade,
	type FxCommand,
	fxFocusPoint,
	updateVisualFx,
	type VisualView,
} from "../../effects/actions.js";
import type { FxSprite } from "../../effects/fx/bridge.js";
import { fxModules } from "../../effects/fx/catalog.js";
import { segmentAt, shadeAt, TIMELINES } from "../../sim/timelines.js";
import type { Entity } from "../../sim/types.js";
import type { RenderContext } from "../render-context.js";
import type { SystemFactory } from "./types.js";

interface ActiveFx {
	readonly command: FxCommand;
	readonly sprite: FxSprite;
	readonly segment: number;
}

interface TimelineVisual {
	readonly layer: Container;
	readonly graphics: Graphics;
	fx?: ActiveFx;
}

function destroyFx(visual: TimelineVisual): void {
	if (!visual.fx) return;
	visual.layer.removeChild(visual.fx.sprite.sprite);
	visual.fx.sprite.destroy();
	visual.fx = undefined;
}

export const createTimelineVisualSystem: SystemFactory<RenderContext> = (
	ctx,
) => {
	const visuals = new Map<Entity, TimelineVisual>();

	function cleanup(entity: Entity): void {
		const visual = visuals.get(entity);
		if (!visual) return;
		destroyFx(visual);
		visual.layer.removeFromParent();
		visual.graphics.destroy();
		visual.layer.destroy();
		visuals.delete(entity);
	}

	function ensureVisual(entity: Entity): TimelineVisual {
		const existing = visuals.get(entity);
		if (existing) return existing;
		const layer = new Container();
		const graphics = new Graphics();
		layer.addChild(graphics);
		ctx.render.layers.window.addChild(layer);
		const visual: TimelineVisual = { layer, graphics };
		visuals.set(entity, visual);
		return visual;
	}

	const system = (dt: number): void => {
		const requests = [...ctx.game.world.with("timeline")];
		const active: Set<Entity> = new Set(requests);
		for (const entity of [...visuals.keys()]) {
			if (!active.has(entity)) cleanup(entity);
		}

		for (const request of requests) {
			const { definitionId, target, elapsed } = request.timeline;
			const definition = TIMELINES[definitionId];
			const segment = segmentAt(definition, elapsed);
			const step = definition.steps[segment.index];
			const view: VisualView = {
				viewport: ctx.game.viewport,
				camera: ctx.render.camera.camera,
				registry: ctx.render.registry,
				target,
				spotlight: Boolean(definition.spotlight),
			};
			const visual = ensureVisual(request);
			drawShade(
				visual.graphics,
				shadeAt(definition, segment.index, segment.progress),
				view,
			);

			const command = step.visuals?.find(
				(value): value is FxCommand => value.op === "fx",
			);
			if (!command) {
				destroyFx(visual);
				continue;
			}
			if (!visual.fx || visual.fx.segment !== segment.index) {
				destroyFx(visual);
				const [width, height] = fxModules[command.id].meta.size ?? [64, 64];
				const focus = command.focus
					? fxFocusPoint(view, width, height)
					: undefined;
				const sprite = createVisualFx(
					command,
					ctx.game.viewport.screen,
					undefined,
					focus,
				);
				visual.layer.addChild(sprite.sprite);
				visual.fx = { command, sprite, segment: segment.index };
			}
			updateVisualFx(visual.fx.sprite, command, dt, target.position);
		}
	};

	system.dispose = () => {
		for (const entity of [...visuals.keys()]) cleanup(entity);
	};
	return system;
};
