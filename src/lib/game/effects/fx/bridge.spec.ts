import { describe, expect, it } from "vitest";
import { publishedFrames } from "../../../../../tests/setup/canvas.js";
import { createFxSprite } from "./bridge.js";
import { fxModules } from "./catalog.js";

describe("pixelfx sprite bridge", () => {
	it("draws the campfire deterministically at the effect origin", () => {
		const module = fxModules["fire/campfire"];

		const position = { x: 10, y: 20 };
		const first = createFxSprite(module, { seed: 3 });
		const second = createFxSprite(module, { seed: 3 });
		first.update(0.5, position);
		second.update(0.5, position);

		expect(first.pixels).toEqual(second.pixels);
		expect(
			first.pixels.some((value, index) => index % 4 === 3 && value > 0),
		).toBe(true);
		expect(first.sprite.x).toBe(position.x);
		expect(first.sprite.y).toBe(position.y);
		const [width, height] = module.meta.size ?? [64, 64];
		const [originX, originY] = module.meta.origin ?? [width / 2, height];
		expect(first.sprite.anchor.x).toBeCloseTo(originX / width);
		expect(first.sprite.anchor.y).toBeCloseTo(originY / height);

		first.destroy();
		second.destroy();
	});

	it("advances campfire frames as time passes", () => {
		const module = fxModules["fire/campfire"];
		const instance = createFxSprite(module, {});
		instance.update(0.5, { x: 10, y: 20 });
		const first = instance.pixels.slice();
		instance.update(0.5, { x: 10, y: 20 });

		expect(instance.pixels).not.toEqual(first);
		instance.destroy();
	});

	it("publishes every frame into the canvas texture", () => {
		const module = fxModules["fire/campfire"];
		const instance = createFxSprite(module, {});
		instance.update(0.5, { x: 10, y: 20 });
		const first = publishedFrames.at(-1)?.data.slice();

		instance.update(0.5, { x: 10, y: 20 });

		const last = publishedFrames.at(-1);
		expect(last && new Uint8Array(last.data.buffer)).toEqual(instance.pixels);
		expect(last?.data).not.toEqual(first);
		instance.destroy();
	});

	it("registers the star iris transition", () => {
		const size = fxModules["transitions/star-iris"].meta.size;
		expect(size).toHaveLength(2);
		expect(size?.every((dimension) => dimension > 0)).toBe(true);
	});
});
