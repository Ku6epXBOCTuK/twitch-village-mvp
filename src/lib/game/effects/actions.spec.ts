import { type BitmapText, Circle, Container, type Graphics } from "pixi.js";
import { describe, expect, it } from "vitest";
import { cameraToScreen } from "../sim/camera.js";
import { makeRenderContext, makeEntity } from "../testing.js";
import { shadeBackground } from "./actions.js";
import type { EffectRuntime } from "./types.js";

function runtime(label?: BitmapText): EffectRuntime {
	const layer = new Container();
	const ctx = makeRenderContext();
	const target = makeEntity({ position: { x: 100, y: 100 } });
	if (label) ctx.render.registry.labels.set(target, label);
	return {
		read: {
			world: ctx.game.world,
			viewport: ctx.game.viewport,
			camera: ctx.render.camera.camera,
			registry: ctx.render.registry,
		},
		commands: {
			requestFocus(focusTarget) {
				ctx.game.world.add({ focusRequest: { target: focusTarget } });
			},
		},
		layer,
		target,
		channels: new Map(),
		resources: new Map(),
	};
}

describe("shadeBackground", () => {
	it("keeps the shade graphic between phases", () => {
		const rt = runtime();
		const fadeIn = shadeBackground(0.5, 0.5)(rt);
		fadeIn.enter?.(rt);
		fadeIn.update?.(0.5, rt);
		const graphic = rt.resources.get("shade.alpha");
		expect(graphic).toBeDefined();
		expect(rt.channels.get("shade.alpha")).toBeCloseTo(0.5);

		fadeIn.exit?.(rt);

		const fadeOut = shadeBackground(0, 0.5)(rt);
		fadeOut.enter?.(rt);
		expect(rt.resources.get("shade.alpha")).toBe(graphic);
		fadeOut.update?.(0.5, rt);
		expect(rt.channels.get("shade.alpha")).toBeCloseTo(0);
	});

	it("fits the label inside a single hole ring", () => {
		const label = {
			x: 100,
			y: 64,
			width: 40,
			height: 12,
		} as unknown as BitmapText;
		const rt = runtime(label);
		const action = shadeBackground(0.5, 0.5)(rt);
		action.enter?.(rt);
		action.update?.(0.5, rt);

		const graphic = rt.resources.get("shade.alpha") as Graphics;
		const fill = graphic.context.instructions.find(
			(instruction) => instruction.action === "fill",
		);
		const hole = fill && "hole" in fill.data ? fill.data.hole : undefined;
		expect(hole?.instructions.some((part) => part.action === "addPath")).toBe(
			false,
		);

		const shape = hole?.shapePath.shapePrimitives[0]?.shape;
		expect(shape).toBeInstanceOf(Circle);
		const at = cameraToScreen(rt.read.camera, rt.read.viewport.screen, {
			x: 100,
			y: 100,
		});
		const corner = cameraToScreen(rt.read.camera, rt.read.viewport.screen, {
			x: 80,
			y: 52,
		});
		expect((shape as Circle).radius).toBeGreaterThanOrEqual(
			Math.hypot(corner.x - at.x, corner.y - at.y),
		);
	});
});
