import { describe, expect, it } from "vitest";
import { ensureCamera, findCamera } from "#lib/game/sim/camera.js";
import { createGameCore } from "#lib/game/sim/core.js";
import { createLevel } from "#lib/game/sim/level.js";
import { createLogicSystems } from "#lib/game/sim/systems/index.js";
import { createDefaultTerrain } from "#lib/game/sim/tiles/index.js";
import { createViewerCommandService } from "#lib/game/sim/viewer-commands.js";
import { createViewerRoster } from "#lib/game/sim/viewer-roster.js";
import { createViewerStateController } from "#lib/game/sim/viewer-state.js";
import { makeGameRuntime } from "#lib/game/testing.js";

describe("chop camera follow", () => {
	it("follows the worker to the forest outside the default view", () => {
		const level = createLevel(createDefaultTerrain(), { x: 0, y: 0 });
		const game = makeGameRuntime([], {
			mode: "background",
			screen: { width: 800, height: 600 },
			level,
			rng: () => 0.5,
			measureText: () => ({ width: 0, height: 0 }),
		});
		ensureCamera(game);
		const viewerState = createViewerStateController();
		const core = createGameCore(
			game,
			createLogicSystems(game),
			createViewerRoster(game, viewerState),
			createViewerCommandService(game, viewerState),
		);

		core.joinViewer({ userId: "u1", user: "alice", login: "alice" });
		core.assignJob("u1", "chop");

		const cameraState = findCamera(game.world)?.camera;
		if (!cameraState) throw new Error("camera is missing; add a camera entity");
		const initialCenter = { ...cameraState.center };

		for (let i = 0; i < 300; i++) core.step(1 / 30);

		const viewer = [...game.world.with("viewer", "worker", "position")][0]!;
		expect(viewer.worker.kind).toBe("chop");
		expect(cameraState.center.x).not.toBeCloseTo(initialCenter.x, 0);
		expect(
			Math.hypot(
				cameraState.center.x - viewer.position.x,
				cameraState.center.y - viewer.position.y,
			),
		).toBeLessThan(
			Math.hypot(
				initialCenter.x - viewer.position.x,
				initialCenter.y - viewer.position.y,
			),
		);
	});
});
