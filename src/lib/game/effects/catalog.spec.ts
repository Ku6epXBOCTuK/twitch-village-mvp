import { describe, expect, it } from "vitest";
import { type FxId, fxModules } from "./fx/catalog.js";
import { makeRenderContext, makeEntity } from "../testing.js";
import { gameEffects } from "./catalog.js";
import { createEffectRunner } from "./runner.js";
import type { RenderContext } from "../render/render-context.js";

function deps(ctx: RenderContext) {
	return {
		world: ctx.game.world,
		viewport: ctx.game.viewport,
		camera: ctx.render.camera.camera,
		registry: ctx.render.registry,
		layers: {
			window: ctx.render.layers.window,
			world: ctx.render.layers.world,
		},
	};
}

describe("game effect catalog", () => {
	it("uses only pixelfx ids registered in the fx catalog", () => {
		const ids: FxId[] = [];
		for (const definition of Object.values(gameEffects)) {
			for (const phase of definition.phases) {
				for (const action of phase.actions) {
					const fx = (action as { fx?: FxId }).fx;
					if (fx) ids.push(fx);
				}
			}
		}

		expect(ids.length).toBeGreaterThan(0);
		for (const id of ids) expect(fxModules[id]).toBeDefined();
	});

	it("plays every registered definition", () => {
		const target = makeEntity({ position: { x: 100, y: 100 } });
		const ctx = makeRenderContext([target]);
		const runner = createEffectRunner(deps(ctx));
		const definitions = Object.values(gameEffects);

		for (const definition of definitions) runner.play(definition, target);

		expect(ctx.render.layers.window.children).toHaveLength(definitions.length);
		runner.dispose();
	});
});
