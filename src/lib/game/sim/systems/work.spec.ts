import { describe, expect, it } from "vitest";
import { WORKS } from "#lib/domain/work.js";
import { makeEntity, makeGameLevel, makeGameRuntime } from "../../testing.js";
import {
	CHOP_STANDOFF,
	VIEWER_HEIGHT,
	VIEWER_WIDTH,
	WELL_POSITION,
	WORK_ACQUISITION_REST_DURATION,
	WORK_ARRIVE_DISTANCE,
	WORK_CAMPFIRE_DURATION,
	WORK_DURATION,
	WORK_FETCH_WATER_DURATION,
	WORKER_MAX_STAMINA,
} from "../config.js";
import {
	DEFAULT_CAMPFIRE_POSITION,
	DEFAULT_KITCHEN_POSITION,
} from "../level.js";
import type {
	Entity,
	Position,
	ResourceSourceInstance,
	RestSourceInstance,
	WorkCatalog,
	WorkKind,
} from "../types.js";
import { createWorkSystem } from "./work.js";

const WORK_POINTS = makeGameLevel().workPoints;
const BED_POINTS = WORK_POINTS.bed;
const QUARRY_POINTS = WORK_POINTS.quarry;
const FISHING_POINTS = WORK_POINTS.fishing_spot;

function workerEntity(kind: WorkKind, overrides: Partial<Entity> = {}): Entity {
	return makeEntity({
		viewer: {
			userId: "u1",
			user: "alice",
			login: "alice",
			lastSeen: 0,
		},
		position: { x: 100, y: 100 },
		size: { width: VIEWER_WIDTH * 2, height: VIEWER_HEIGHT * 2 },
		scale: 2,
		walker: {
			direction: 1,
			heading: 0,
			speed: 90,
			timer: 10,
		},
		worker: {
			kind,
			action: WORKS[kind]?.phases[0].action ?? "idle",
			phaseIndex: 0,
			state: "walking",
			timer: 0,
			speed: 30,
			pointIndex: 0,
			carrying: { items: {} },
			stamina: WORKER_MAX_STAMINA,
		},
		...overrides,
	});
}

function arrive(entity: Entity, target: Position) {
	entity.position = { ...target };
}

describe("work system", () => {
	it("keeps walking until the viewer reaches the quarry point", () => {
		const entity = workerEntity("mine");
		const system = createWorkSystem(makeGameRuntime([entity]));

		system(0.016);

		expect(entity.worker?.state).toBe("walking");
		expect(entity.walker?.target).toEqual(QUARRY_POINTS[0]);
	});

	it("starts the phase at the target and stops the walk", () => {
		const entity = workerEntity("plant");
		const system = createWorkSystem(makeGameRuntime([entity]));
		system(0.016);
		arrive(entity, BED_POINTS[0]);

		system(0.016);

		expect(entity.worker?.state).toBe("working");
		expect(entity.worker?.action).toBe("farm");
		expect(entity.worker?.timer).toBe(WORK_DURATION.farm);
		expect(entity.walker?.target).toBeUndefined();
	});

	it("continues on a neighbouring quarry point after the phase is finished", () => {
		const entity = workerEntity("mine");
		const system = createWorkSystem(makeGameRuntime([entity]));
		system(0.016);
		arrive(entity, QUARRY_POINTS[0]);
		system(0.016);

		system(WORK_DURATION.mine + 1);

		expect(entity.worker).toBeDefined();
		expect(entity.worker?.pointIndex).not.toBe(0);
		expect(entity.worker?.state).toBe("walking");
		expect(entity.walker?.target).toEqual(QUARRY_POINTS[1]);
	});

	it("gives two miners different quarry points", () => {
		const first = workerEntity("mine");
		const second = workerEntity("mine", {
			viewer: {
				userId: "u2",
				user: "bob",
				login: "bob",
				lastSeen: 0,
			},
		});
		const system = createWorkSystem(makeGameRuntime([first, second]));

		system(0.016);

		expect(first.worker?.target).toEqual(QUARRY_POINTS[0]);
		expect(second.worker?.target).toEqual(QUARRY_POINTS[1]);
	});

	it("gives two planters different bed points", () => {
		const first = workerEntity("plant");
		const second = workerEntity("plant", {
			viewer: {
				userId: "u2",
				user: "bob",
				login: "bob",
				lastSeen: 0,
			},
		});
		const system = createWorkSystem(makeGameRuntime([first, second]));

		system(0.016);

		expect(first.worker?.target).toEqual(BED_POINTS[0]);
		expect(second.worker?.target).toEqual(BED_POINTS[1]);
	});

	it("gives two choppers different trees", () => {
		const first = workerEntity("chop", { position: { x: 1050, y: 700 } });
		const second = workerEntity("chop", {
			viewer: {
				userId: "u2",
				user: "bob",
				login: "bob",
				lastSeen: 0,
			},
			position: { x: 1050, y: 700 },
		});
		const ctx = makeGameRuntime([first, second], {
			level: makeGameLevel({
				tree: [
					{ x: 1150, y: 700 },
					{ x: 1250, y: 740 },
				],
			}),
		});
		const system = createWorkSystem(ctx);

		system(0.016);

		expect(first.worker?.targetRef?.kind).toBe("tree");
		expect(second.worker?.targetRef?.kind).toBe("tree");
		expect(first.worker?.targetRef?.facing).not.toEqual(
			second.worker?.targetRef?.facing,
		);
	});

	it("falls back deterministically when trees are exhausted", () => {
		const tree = { x: 1150, y: 700 };
		const first = workerEntity("chop", { position: { x: 1050, y: 700 } });
		const second = workerEntity("chop", {
			viewer: {
				userId: "u2",
				user: "bob",
				login: "bob",
				lastSeen: 0,
			},
			position: { x: 1050, y: 700 },
		});
		const ctx = makeGameRuntime([first, second], {
			level: makeGameLevel({ tree: [tree] }),
		});
		const system = createWorkSystem(ctx);

		system(0.016);

		expect(first.worker?.targetRef?.facing).toEqual({ x: tree.x, y: tree.y });
		expect(second.worker?.targetRef?.facing).toEqual({ x: tree.x, y: tree.y });
	});

	it("keeps bed and quarry point bookkeeping separate", () => {
		const miner = workerEntity("mine");
		const planter = workerEntity("plant", {
			viewer: {
				userId: "u2",
				user: "bob",
				login: "bob",
				lastSeen: 0,
			},
		});
		const system = createWorkSystem(makeGameRuntime([miner, planter]));

		system(0.016);

		expect(miner.worker?.target).toEqual(QUARRY_POINTS[0]);
		expect(planter.worker?.target).toEqual(BED_POINTS[0]);
	});

	it("walks to the bed supplied by the level surfaces", () => {
		const bed = { x: 420, y: 240 };
		const entity = workerEntity("plant");
		const level = makeGameLevel({ bed: [bed] });
		const system = createWorkSystem(makeGameRuntime([entity], { level }));

		system(0.016);

		expect(entity.walker?.target).toEqual(bed);
	});

	it("fetches water before watering the same point and moves on", () => {
		const entity = workerEntity("plant");
		const system = createWorkSystem(makeGameRuntime([entity]));
		system(0.016);
		arrive(entity, BED_POINTS[0]);
		system(0.016);

		system(WORK_DURATION.farm + 1);

		expect(entity.worker?.state).toBe("walking");
		expect(entity.worker?.action).toBe("idle");
		expect(entity.walker?.target).toEqual(WELL_POSITION);

		arrive(entity, WELL_POSITION);
		system(0.016);
		expect(entity.worker?.state).toBe("working");
		expect(entity.worker?.timer).toBe(WORK_FETCH_WATER_DURATION);

		system(WORK_FETCH_WATER_DURATION + 1);

		expect(entity.worker?.carrying.items).toEqual({ bucket_of_water: 1 });
		expect(entity.worker?.action).toBe("water");
		expect(entity.walker?.target).toEqual(BED_POINTS[0]);

		arrive(entity, BED_POINTS[0]);
		system(0.016);
		expect(entity.worker?.timer).toBe(WORK_DURATION.water);

		system(WORK_DURATION.water + 1);

		expect(entity.worker?.carrying.items).toEqual({});
		expect(entity.worker?.pointIndex).not.toBe(0);
		expect(entity.walker?.target).toEqual(BED_POINTS[1]);
	});

	it("rests at the campfire when both water sources are claimed", () => {
		const workers = [0, 1, 2].map((index) =>
			workerEntity("plant", {
				viewer: {
					userId: `u${index}`,
					user: `u${index}`,
					login: `u${index}`,
					lastSeen: 0,
				},
			}),
		);
		const system = createWorkSystem(makeGameRuntime(workers));

		system(0.016);
		for (const worker of workers) {
			arrive(worker, worker.worker?.target as Position);
		}
		system(0.016);
		system(WORK_DURATION.farm + 1);

		const waiting = workers[2];
		expect(workers[0].worker?.subroutine?.targetRef?.claimId).toBe("well:main");
		expect(workers[1].worker?.subroutine?.targetRef?.claimId).toBe(
			"river:main",
		);
		expect(waiting.worker?.target).toEqual(DEFAULT_CAMPFIRE_POSITION);
		expect(waiting.worker?.action).toBe("idle");

		for (const worker of workers.slice(0, 2)) {
			arrive(worker, worker.worker?.target as Position);
			system(0.016);
		}
		system(WORK_FETCH_WATER_DURATION + 1);
		expect(workers[0].worker?.carrying.items).toEqual({ bucket_of_water: 1 });
		expect(workers[1].worker?.carrying.items).toEqual({ bucket_of_water: 1 });

		arrive(waiting, DEFAULT_CAMPFIRE_POSITION);
		system(0.016);
		expect(waiting.worker?.state).toBe("working");
		expect(waiting.worker?.timer).toBe(WORK_ACQUISITION_REST_DURATION);

		system(WORK_ACQUISITION_REST_DURATION + 1);
		expect(waiting.worker?.target).toEqual(WELL_POSITION);

		arrive(waiting, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);
		expect(waiting.worker?.carrying.items).toEqual({ bucket_of_water: 1 });
	});

	it("gives log to inventory and selects another tree after chopping", () => {
		const margin = (VIEWER_HEIGHT * 2) / 2;
		const firstTree = { x: 1150, y: 700 };
		const secondTree = { x: 1250, y: 740 };
		const entity = workerEntity("chop", {
			position: { x: 1050, y: 700 },
			inventory: { items: {} },
		});
		const ctx = makeGameRuntime([entity], {
			level: makeGameLevel({ tree: [firstTree, secondTree] }),
		});
		const system = createWorkSystem(ctx);
		system(0.016);

		expect(entity.walker?.target).toEqual({
			x: firstTree.x - CHOP_STANDOFF,
			y: firstTree.y - margin,
		});
		expect(entity.walker?.direction).toBe(1);
		arrive(entity, {
			x: firstTree.x - CHOP_STANDOFF,
			y: firstTree.y - margin,
		});
		system(0.016);
		expect(entity.worker?.timer).toBe(WORK_DURATION.chop);

		system(WORK_DURATION.chop + 1);

		expect(entity.inventory?.items).toEqual({ log: 1 });
		expect(entity.worker?.carrying.items).toEqual({});
		expect(entity.walker?.target).toEqual({
			x: secondTree.x - CHOP_STANDOFF,
			y: secondTree.y - margin,
		});
		expect(entity.walker?.direction).toBe(1);
		expect(entity.worker).toBeDefined();
	});

	it("faces the trunk when the standoff is behind a viewer on the left", () => {
		const tree = { x: 1150, y: 700 };
		const entity = workerEntity("chop", {
			position: { x: tree.x - 8, y: tree.y },
		});
		const ctx = makeGameRuntime([entity], {
			level: makeGameLevel({ tree: [tree] }),
		});

		createWorkSystem(ctx)(0.016);

		expect(entity.walker?.target).toEqual({
			x: tree.x - CHOP_STANDOFF,
			y: tree.y - (VIEWER_HEIGHT * 2) / 2,
		});
		expect(entity.walker?.direction).toBe(1);
	});

	it("faces the trunk when the standoff is behind a viewer on the right", () => {
		const tree = { x: 1150, y: 700 };
		const entity = workerEntity("chop", {
			position: { x: tree.x + 8, y: tree.y },
		});
		const ctx = makeGameRuntime([entity], {
			level: makeGameLevel({ tree: [tree] }),
		});

		createWorkSystem(ctx)(0.016);

		expect(entity.walker?.target).toEqual({
			x: tree.x + CHOP_STANDOFF,
			y: tree.y - (VIEWER_HEIGHT * 2) / 2,
		});
		expect(entity.walker?.direction).toBe(-1);
	});

	it("runs a custom recipe without changing the system", () => {
		const customKind = "custom" as WorkKind;
		const works: WorkCatalog = {
			[customKind]: {
				name: "!custom",
				aliases: [],
				phases: [
					{ action: "farm", target: "bed", duration: 1 },
					{ action: "water", target: "bed", duration: 2 },
					{ action: "mine", target: "bed", duration: 3 },
				],
				nextPoint: "bed",
			},
		};
		const entity = workerEntity(customKind);
		const system = createWorkSystem({ ...makeGameRuntime([entity]), works });
		system(0.016);
		arrive(entity, BED_POINTS[0]);

		system(0.016);
		expect(entity.worker?.action).toBe("farm");
		system(2);
		expect(entity.worker?.action).toBe("water");
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(3);
		expect(entity.worker?.action).toBe("mine");
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(4);
		expect(entity.worker?.action).toBe("farm");
	});

	it("applies inventory input-output effect from a phase", () => {
		const customKind = "cookEffect" as WorkKind;
		const works: WorkCatalog = {
			[customKind]: {
				name: "!cookEffect",
				aliases: [],
				phases: [
					{
						action: "idle",
						target: "campfire",
						duration: 1,
						inventoryEffect: {
							inputs: [{ resource: "raw_fish", count: 1 }],
							outputs: [{ resource: "log", count: 1 }],
						},
					},
				],
				nextPoint: "bed",
			},
		};
		const entity = workerEntity(customKind, {
			inventory: { items: { raw_fish: 1 } },
		});
		const system = createWorkSystem({ ...makeGameRuntime([entity]), works });
		system(0.016);
		arrive(entity, DEFAULT_CAMPFIRE_POSITION);
		system(0.016);
		system(2);

		expect(entity.inventory?.items).toEqual({ log: 1 });
	});

	it("arrives at the point inside the arrival distance", () => {
		const entity = workerEntity("mine", {
			position: {
				x: QUARRY_POINTS[0].x + WORK_ARRIVE_DISTANCE,
				y: QUARRY_POINTS[0].y,
			},
		});
		const system = createWorkSystem(makeGameRuntime([entity]));
		system(0.016);
		system(0.016);

		expect(entity.worker?.state).toBe("working");
	});

	it("gives raw fish at the fishing spot and continues the cycle", () => {
		const entity = workerEntity("fish", {
			inventory: { items: {} },
		});
		const system = createWorkSystem(makeGameRuntime([entity]));

		system(0.016);

		expect(entity.worker?.state).toBe("walking");
		expect(entity.walker?.target).toEqual(FISHING_POINTS[0]);

		arrive(entity, FISHING_POINTS[0]);
		system(0.016);

		expect(entity.worker?.state).toBe("working");
		expect(entity.worker?.action).toBe("fishCast");
		expect(entity.worker?.timer).toBe(WORK_DURATION.fishCast);

		system(WORK_DURATION.fishCast + 1);

		expect(entity.worker?.action).toBe("fishPull");
		expect(entity.worker?.state).toBe("walking");

		system(0.016);

		expect(entity.worker?.state).toBe("working");
		expect(entity.worker?.timer).toBe(WORK_DURATION.fishPull);
		expect(entity.inventory?.items.raw_fish).toBeUndefined();

		system(WORK_DURATION.fishPull + 1);

		expect(entity.inventory?.items.raw_fish).toBe(1);
		expect(entity.worker?.state).toBe("walking");
		expect(entity.walker?.target).toEqual(FISHING_POINTS[0]);
	});

	it("cooks raw fish into cooked fish at the kitchen", () => {
		const entity = workerEntity("cook", {
			inventory: { items: { raw_fish: 2 } },
		});
		const system = createWorkSystem(makeGameRuntime([entity]));

		system(0.016);

		expect(entity.walker?.target).toEqual(DEFAULT_KITCHEN_POSITION);
		expect(entity.worker?.action).toBe("cook");

		arrive(entity, DEFAULT_KITCHEN_POSITION);
		system(0.016);

		expect(entity.worker?.state).toBe("working");
		expect(entity.worker?.timer).toBe(WORK_DURATION.cook);

		system(WORK_DURATION.cook + 1);

		expect(entity.inventory?.items).toEqual({
			raw_fish: 1,
			cooked_fish: 1,
		});
	});

	it("picks well over river for bucket_of_water when well is available", () => {
		const well: ResourceSourceInstance = {
			id: "well:test",
			kind: "well",
			position: { x: 2200, y: 900 },
			yields: [{ resource: "bucket_of_water", extractionCost: 1 }],
		};
		const river: ResourceSourceInstance = {
			id: "river:test",
			kind: "river",
			position: { x: 500, y: 100 },
			yields: [{ resource: "bucket_of_water", extractionCost: 0 }],
		};
		const entity = workerEntity("plant", {
			position: { x: 100, y: 100 },
		});
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({}, [well, river]),
			}),
		);

		system(0.016);
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.farm + 1);

		expect(entity.walker?.target).toEqual(well.position);
		expect(entity.worker?.action).toBe("idle");
	});

	it("picks closest available source when conditions are equal", () => {
		const farWell: ResourceSourceInstance = {
			id: "well:far",
			kind: "well",
			position: { x: 2200, y: 900 },
			yields: [{ resource: "bucket_of_water", extractionCost: 1 }],
		};
		const nearWell: ResourceSourceInstance = {
			id: "well:near",
			kind: "well",
			position: { x: 1700, y: 800 },
			yields: [{ resource: "bucket_of_water", extractionCost: 1 }],
		};
		const entity = workerEntity("plant", {
			position: { x: 100, y: 100 },
		});
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({}, [farWell, nearWell]),
			}),
		);

		system(0.016);
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.farm + 1);

		expect(entity.walker?.target).toEqual(nearWell.position);
	});

	it("acquires resource from a newly added source without recipe changes", () => {
		const well: ResourceSourceInstance = {
			id: "well:new",
			kind: "well",
			position: { x: 260, y: 120 },
			yields: [{ resource: "bucket_of_water", extractionCost: 1 }],
		};
		const entity = workerEntity("plant", {
			position: { x: 100, y: 100 },
		});
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({}, [well]),
			}),
		);

		system(0.016);
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.farm + 1);

		expect(entity.walker?.target).toEqual(well.position);
		arrive(entity, well.position);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);

		expect(entity.worker?.carrying.items).toEqual({ bucket_of_water: 1 });
	});

	it("deducts stamina on cycle completion and interrupts for rest when exhausted", () => {
		const entity = workerEntity("mine");
		const system = createWorkSystem(makeGameRuntime([entity]));

		for (let cycle = 0; cycle < WORKER_MAX_STAMINA; cycle++) {
			system(0.016);
			const target = entity.worker?.target;
			expect(target).toBeDefined();
			arrive(entity, target as Position);
			system(0.016);
			system(WORK_DURATION.mine + 1);
		}

		expect(entity.worker?.stamina).toBe(0);
		expect(entity.worker?.subroutine).toBeDefined();
		expect(entity.worker?.target).toEqual(DEFAULT_CAMPFIRE_POSITION);
		expect(entity.worker?.action).toBe("idle");
	});

	it("restores stamina at rest source and resumes the job cycle", () => {
		const entity = workerEntity("mine");
		const system = createWorkSystem(makeGameRuntime([entity]));

		for (let cycle = 0; cycle < WORKER_MAX_STAMINA; cycle++) {
			system(0.016);
			arrive(entity, entity.worker?.target as Position);
			system(0.016);
			system(WORK_DURATION.mine + 1);
		}

		arrive(entity, DEFAULT_CAMPFIRE_POSITION);
		system(0.016);
		expect(entity.worker?.state).toBe("working");
		system(WORK_CAMPFIRE_DURATION + 1);

		expect(entity.worker?.stamina).toBe(WORKER_MAX_STAMINA);
		expect(entity.worker?.subroutine).toBeUndefined();
		expect(entity.worker?.phaseIndex).toBe(0);
		expect(entity.worker?.state).toBe("walking");
		expect(entity.worker?.kind).toBe("mine");
		expect(entity.worker?.target).toEqual(QUARRY_POINTS[5]);
	});

	it("does not interrupt a multi-phase cycle mid-way", () => {
		const entity = workerEntity("plant", {
			worker: {
				kind: "plant",
				action: WORKS.plant.phases[0].action,
				phaseIndex: 0,
				state: "walking",
				timer: 0,
				speed: 30,
				pointIndex: 0,
				carrying: { items: {} },
				stamina: 1,
			},
		});
		const system = createWorkSystem(makeGameRuntime([entity]));

		system(0.016);
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.farm + 1);

		expect(entity.worker?.action).toBe("idle");
		expect(entity.walker?.target).toEqual(WELL_POSITION);

		arrive(entity, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.water + 1);

		expect(entity.worker?.stamina).toBe(0);
		expect(entity.worker?.subroutine).toBeDefined();
		expect(entity.worker?.target).toEqual(DEFAULT_CAMPFIRE_POSITION);
	});

	it("selects the nearest rest source by distance", () => {
		const far: RestSourceInstance = {
			id: "campfire:far",
			kind: "campfire",
			position: { x: 3000, y: 3000 },
			duration: 10,
		};
		const near: RestSourceInstance = {
			id: "campfire:near",
			kind: "campfire",
			position: { x: 200, y: 200 },
			duration: 10,
		};
		const entity = workerEntity("mine", {
			position: { x: 100, y: 100 },
			worker: {
				kind: "mine",
				action: WORKS.mine.phases[0].action,
				phaseIndex: 0,
				state: "walking",
				timer: 0,
				speed: 30,
				pointIndex: 0,
				carrying: { items: {} },
				stamina: 0,
			},
		});
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({}, [], [far, near]),
			}),
		);

		system(0.016);

		expect(entity.worker?.target).toEqual(near.position);
		expect(entity.worker?.subroutine?.targetRef?.kind).toBe("rest_source");
	});

	it("resumes at the correct cycle state after rest", () => {
		const entity = workerEntity("mine");
		const system = createWorkSystem(makeGameRuntime([entity]));

		for (let cycle = 0; cycle < WORKER_MAX_STAMINA; cycle++) {
			system(0.016);
			arrive(entity, entity.worker?.target as Position);
			system(0.016);
			system(WORK_DURATION.mine + 1);
		}

		const pointIndexAfterRest = entity.worker?.pointIndex;
		arrive(entity, DEFAULT_CAMPFIRE_POSITION);
		system(0.016);
		system(WORK_CAMPFIRE_DURATION + 1);

		expect(entity.worker?.phaseIndex).toBe(0);
		expect(entity.worker?.subroutine).toBeUndefined();
		expect(entity.worker?.pointIndex).toBe(pointIndexAfterRest);
		expect(entity.worker?.target).toEqual(
			QUARRY_POINTS[(pointIndexAfterRest ?? 0) % QUARRY_POINTS.length],
		);
	});

	it("supports data-driven cycle stamina cost", () => {
		const customKind = "heavy" as WorkKind;
		const works: WorkCatalog = {
			[customKind]: {
				name: "!heavy",
				aliases: [],
				phases: [
					{
						action: "mine",
						target: "quarry",
						duration: WORK_DURATION.mine,
					},
				],
				nextPoint: "quarry",
				staminaCost: 3,
			},
		};
		const entity = workerEntity(customKind);
		const system = createWorkSystem({ ...makeGameRuntime([entity]), works });

		system(0.016);
		arrive(entity, QUARRY_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.mine + 1);

		expect(entity.worker?.stamina).toBe(WORKER_MAX_STAMINA - 3);
		expect(entity.worker?.target).toEqual(DEFAULT_CAMPFIRE_POSITION);
		expect(entity.worker?.subroutine?.targetRef?.kind).toBe("rest_source");
	});
});
