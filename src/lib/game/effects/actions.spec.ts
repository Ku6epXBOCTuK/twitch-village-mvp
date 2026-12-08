import { type BitmapText, Circle, Graphics } from "pixi.js";
import { describe, expect, it } from "vitest";
import { cameraToScreen } from "../sim/camera.js";
import { makeEntity, makeRenderContext } from "../testing.js";
import { drawShade, type VisualView } from "./actions.js";

function view(label?: BitmapText): { graphics: Graphics; view: VisualView } {
	const ctx = makeRenderContext();
	const target = makeEntity({ position: { x: 100, y: 100 } });
	if (label) ctx.render.registry.labels.set(target, label);
	return {
		graphics: new Graphics(),
		view: {
			viewport: ctx.game.viewport,
			camera: ctx.render.camera.camera,
			registry: ctx.render.registry,
			target,
			spotlight: false,
		},
	};
}

describe("drawShade", () => {
	it("fits the label inside a single hole ring", () => {
		const label = {
			x: 100,
			y: 64,
			width: 40,
			height: 12,
		} as unknown as BitmapText;
		const { graphics, view: ctx } = view(label);
		drawShade(graphics, 0.5, ctx);

		const fill = graphics.context.instructions.find(
			(instruction) => instruction.action === "fill",
		);
		const hole = fill && "hole" in fill.data ? fill.data.hole : undefined;
		expect(hole?.instructions.some((part) => part.action === "addPath")).toBe(
			false,
		);

		const shape = hole?.shapePath.shapePrimitives[0]?.shape;
		expect(shape).toBeInstanceOf(Circle);
		const at = cameraToScreen(ctx.camera, ctx.viewport.screen, {
			x: 100,
			y: 100,
		});
		const corner = cameraToScreen(ctx.camera, ctx.viewport.screen, {
			x: 80,
			y: 52,
		});
		expect((shape as Circle).radius).toBeGreaterThanOrEqual(
			Math.hypot(corner.x - at.x, corner.y - at.y),
		);
	});

	it("clears the graphic when the shade is gone", () => {
		const { graphics, view: ctx } = view();
		drawShade(graphics, 0.5, ctx);
		expect(graphics.context.instructions.length).toBeGreaterThan(0);

		drawShade(graphics, 0, ctx);
		expect(graphics.context.instructions).toHaveLength(0);
	});
});
