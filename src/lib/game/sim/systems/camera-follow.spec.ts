import { describe, expect, it } from "vitest";
import { ensureCamera, findCamera } from "../camera.js";
import { createDirectorState } from "../interest/director.js";
import { makeEntity, makeGameRuntime } from "../testing.js";
import { createCameraFollowSystem } from "./camera-follow.js";

function withDirector(target: ReturnType<typeof makeEntity>) {
	const game = makeGameRuntime([target]);
	ensureCamera(game);
	const director = game.world.add({ director: createDirectorState(0) });
	game.world.update(director, "director", {
		...director.director,
		focusEntity: target,
		generation: 1,
	});
	return game;
}

describe("camera follow system", () => {
	it("pans to the director target without render context", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const game = withDirector(target);
		const camera = findCamera(game.world)?.camera;
		if (!camera) throw new Error("camera is missing");

		createCameraFollowSystem(game)(0);

		expect(camera.pan?.target).toBe(target);
		expect(camera.zoomTween).toBeDefined();
	});

	it("yields to an active timeline and resumes afterwards", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const game = withDirector(target);
		const camera = findCamera(game.world)?.camera;
		if (!camera) throw new Error("camera is missing");
		const system = createCameraFollowSystem(game);
		const timeline = game.world.add({
			timeline: {
				definitionId: "focusViewer",
				target,
				elapsed: 0,
				segment: 0,
			},
		});

		system(0);
		expect(camera.pan).toBeUndefined();

		game.world.remove(timeline);
		system(0);
		expect(camera.pan?.target).toBe(target);
	});
});
