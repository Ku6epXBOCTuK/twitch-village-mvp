import { describe, expect, it } from "vitest";
import {
	STAMINA_CAPACITY,
	WORK_CAMPFIRE_DURATION,
	WORK_FETCH_WATER_DURATION,
} from "#lib/domain/catalog.js";
import { WORKS } from "#lib/domain/work.js";
import { makeEntity, makeGameLevel, makeGameRuntime } from "../../testing.js";
import {
	CHOP_STANDOFF,
	VIEWER_HEIGHT,
	VIEWER_WIDTH,
	WATER_SOURCE_POSITION,
	WELL_POSITION,
	WORK_ARRIVE_DISTANCE,
	WORK_DURATION,
} from "../config.js";
import { countItem, createWallet } from "../inventory.js";
import {
	DEFAULT_CAMPFIRE_POSITION,
	DEFAULT_KITCHEN_POSITION,
} from "../level.js";
import type { Entity, Position, WorkCatalog, WorkKind } from "../types.js";
import { createWorkSystem } from "./work.js";

const PLACE_POINTS = makeGameLevel().placePoints;
const BED_POINTS = PLACE_POINTS.bed;
const QUARRY_POINTS = PLACE_POINTS.quarry;
const FISHING_POINTS = PLACE_POINTS.fishing_spot;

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
		inventory: createWallet(),
		worker: {
			kind,
			action: WORKS[kind]?.phases[0].action ?? "idle",
			phaseIndex: 0,
			state: "walking",
			timer: 0,
			speed: 30,
			pointIndices: {},
			subroutine: undefined,
		},
		...overrides,
	});
}

function arrive(entity: Entity, target: Position) {
	entity.position = { ...target };
}

function completeCycle(
	entity: Entity,
	system: (dt: number) => void,
	duration: number,
) {
	system(0.016);
	const target = entity.worker?.target;
	if (!target) throw new Error("No work target");
	arrive(entity, target);
	system(0.016);
	system(duration + 1);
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
		arrive(entity, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);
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
		expect(entity.worker?.pointIndices.quarry).not.toBe(0);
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

	it("gives two planters different water sources", () => {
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

		expect(first.worker?.target).toEqual(WELL_POSITION);
		expect(second.worker?.target).toEqual(WATER_SOURCE_POSITION);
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

		expect(planter.worker?.target).toEqual(WELL_POSITION);
		system(0.016);
		expect(miner.worker?.target).toEqual(QUARRY_POINTS[0]);
		arrive(planter, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);
		expect(planter.worker?.target).toEqual(BED_POINTS[0]);
	});

	it("walks to the bed supplied by the level places", () => {
		const bed = { x: 420, y: 240 };
		const entity = workerEntity("plant");
		const level = makeGameLevel({ bed: [bed] });
		const system = createWorkSystem(makeGameRuntime([entity], { level }));
		system(0.016);
		arrive(entity, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);

		expect(entity.walker?.target).toEqual(bed);
	});

	it("fetches water before watering and applies the bed exchange once", () => {
		const entity = workerEntity("plant");
		const system = createWorkSystem(makeGameRuntime([entity]));
		system(0.016);
		arrive(entity, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);

		expect(countItem(entity.inventory ?? {}, "bucket_of_water")).toBe(1);
		expect(entity.worker?.action).toBe("farm");
		expect(entity.walker?.target).toEqual(BED_POINTS[0]);

		arrive(entity, BED_POINTS[0]);
		system(0.016);
		expect(entity.worker?.timer).toBe(WORK_DURATION.farm);
		system(WORK_DURATION.farm + 1);

		expect(countItem(entity.inventory ?? {}, "bucket_of_water")).toBe(1);
		expect(entity.worker?.action).toBe("water");
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.water + 1);

		expect(countItem(entity.inventory ?? {}, "crop")).toBe(1);
		expect(countItem(entity.inventory ?? {}, "bucket_of_water")).toBe(0);
		expect(countItem(entity.inventory ?? {}, "stamina")).toBe(
			STAMINA_CAPACITY - 1,
		);
		expect(entity.worker?.pointIndices.bed).not.toBe(0);
	});

	it("uses the river when the well is claimed", () => {
		const workers = [0, 1].map((index) =>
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

		expect(workers[0].worker?.target).toEqual(WELL_POSITION);
		expect(workers[1].worker?.target).toEqual({ x: 2368, y: 928 });
	});

	it("gives log to inventory and selects another tree after chopping", () => {
		const margin = (VIEWER_HEIGHT * 2) / 2;
		const firstTree = { x: 1150, y: 700 };
		const secondTree = { x: 1250, y: 740 };
		const entity = workerEntity("chop", {
			position: { x: 1050, y: 700 },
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

		expect(countItem(entity.inventory ?? {}, "log")).toBe(1);
		expect(entity.walker?.target).toEqual({
			x: secondTree.x - CHOP_STANDOFF,
			y: secondTree.y - margin,
		});
		expect(entity.walker?.direction).toBe(1);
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
					{ action: "farm", target: "bed", duration: 1, interest: 0 },
					{ action: "water", target: "bed", duration: 2, interest: 0 },
					{ action: "mine", target: "bed", duration: 3, interest: 0 },
				],
				nextPlace: "bed",
			},
		};
		const entity = workerEntity(customKind);
		const level = makeGameLevel({ bed: [{ x: 300, y: 300 }] });
		const system = createWorkSystem({
			...makeGameRuntime([entity], { level }),
			works,
		});
		system(0.016);
		arrive(entity, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);
		arrive(entity, { x: 300, y: 300 });

		system(0.016);
		expect(entity.worker?.action).toBe("farm");
		system(2);
		expect(entity.worker?.action).toBe("water");
		arrive(entity, { x: 300, y: 300 });
		system(0.016);
		system(3);
		expect(entity.worker?.action).toBe("mine");
		arrive(entity, { x: 300, y: 300 });
		system(0.016);
		system(4);
		expect(entity.worker?.action).toBe("idle");
		expect(entity.walker?.target).toEqual(WELL_POSITION);
	});

	it("applies the place exchange at the end of a cycle", () => {
		const customKind = "bedCycle" as WorkKind;
		const works: WorkCatalog = {
			[customKind]: {
				name: "!bedCycle",
				aliases: [],
				phases: [{ action: "farm", target: "bed", duration: 1, interest: 0 }],
				nextPlace: "bed",
			},
		};
		const entity = workerEntity(customKind, {
			inventory: createWallet(),
		});
		const bed = { x: 300, y: 300 };
		const system = createWorkSystem({
			...makeGameRuntime([entity], {
				level: makeGameLevel({ bed: [bed], well: [{ x: 150, y: 150 }] }),
			}),
			works,
		});
		system(0.016);
		arrive(entity, { x: 150, y: 150 });
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);
		arrive(entity, bed);
		system(0.016);
		system(2);

		expect(countItem(entity.inventory ?? {}, "crop")).toBe(1);
		expect(countItem(entity.inventory ?? {}, "bucket_of_water")).toBe(0);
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
		const entity = workerEntity("fish");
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
		expect(countItem(entity.inventory ?? {}, "raw_fish")).toBe(0);

		system(0.016);

		expect(entity.worker?.state).toBe("working");
		expect(entity.worker?.timer).toBe(WORK_DURATION.fishPull);

		system(WORK_DURATION.fishPull + 1);

		expect(countItem(entity.inventory ?? {}, "raw_fish")).toBe(1);
		expect(entity.worker?.state).toBe("walking");
		expect(entity.walker?.target).toEqual(FISHING_POINTS[0]);
	});

	it("cooks raw fish into cooked fish at the kitchen", () => {
		const entity = workerEntity("cook", {
			inventory: { ...createWallet(), raw_fish: 2 },
		});
		const system = createWorkSystem(makeGameRuntime([entity]));

		system(0.016);

		expect(entity.walker?.target).toEqual(DEFAULT_KITCHEN_POSITION);
		expect(entity.worker?.action).toBe("cook");

		arrive(entity, DEFAULT_KITCHEN_POSITION);
		system(0.016);
		system(WORK_DURATION.cook + 1);

		expect(countItem(entity.inventory ?? {}, "raw_fish")).toBe(1);
		expect(countItem(entity.inventory ?? {}, "cooked_fish")).toBe(1);
	});

	it("uses every kitchen place from level data when one is claimed", () => {
		const first = { x: 100, y: 100 };
		const second = { x: 200, y: 200 };
		const firstWorker = workerEntity("cook", {
			inventory: { ...createWallet(), raw_fish: 1 },
		});
		const secondWorker = workerEntity("cook", {
			inventory: { ...createWallet(), raw_fish: 1 },
		});
		const system = createWorkSystem(
			makeGameRuntime([firstWorker, secondWorker], {
				level: makeGameLevel({ kitchen: [first, second] }),
			}),
		);

		system(0.016);

		expect(firstWorker.walker?.target).toEqual(first);
		expect(secondWorker.walker?.target).toEqual(second);
	});

	it("picks well over river for water when well is available", () => {
		const well = { x: 2200, y: 900 };
		const river = { x: 500, y: 100 };
		const entity = workerEntity("plant", { position: { x: 100, y: 100 } });
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({ well: [well], river: [river] }),
			}),
		);

		system(0.016);

		expect(entity.walker?.target).toEqual(well);
		expect(entity.worker?.action).toBe("idle");
	});

	it("picks the closest producer when priority is equal", () => {
		const farWell = { x: 2200, y: 900 };
		const nearWell = { x: 1700, y: 800 };
		const entity = workerEntity("plant", { position: { x: 100, y: 100 } });
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({
					well: [farWell, nearWell],
					river: [],
				}),
			}),
		);

		system(0.016);

		expect(entity.walker?.target).toEqual(nearWell);
	});

	it("acquires a resource from a newly added place without recipe changes", () => {
		const well = { x: 260, y: 120 };
		const entity = workerEntity("plant", { position: { x: 100, y: 100 } });
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({ well: [well] }),
			}),
		);

		system(0.016);
		arrive(entity, well);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);

		expect(countItem(entity.inventory ?? {}, "bucket_of_water")).toBe(1);
	});

	it("deducts stamina from the shared wallet and interrupts for rest when exhausted", () => {
		const entity = workerEntity("mine");
		const system = createWorkSystem(makeGameRuntime([entity]));

		for (let cycle = 0; cycle < STAMINA_CAPACITY; cycle++) {
			completeCycle(entity, system, WORK_DURATION.mine);
		}

		expect(countItem(entity.inventory ?? {}, "stamina")).toBe(0);
		expect(entity.worker?.subroutine).toBeDefined();
		expect(entity.worker?.target).toEqual(DEFAULT_CAMPFIRE_POSITION);
		expect(entity.worker?.action).toBe("idle");
	});

	it("restores stamina at a stamina producer and resumes the job cycle", () => {
		const entity = workerEntity("mine");
		const system = createWorkSystem(makeGameRuntime([entity]));

		for (let cycle = 0; cycle < STAMINA_CAPACITY; cycle++) {
			completeCycle(entity, system, WORK_DURATION.mine);
		}

		const pointIndexAfterRest = entity.worker?.pointIndices.quarry;
		arrive(entity, DEFAULT_CAMPFIRE_POSITION);
		system(0.016);
		system(WORK_CAMPFIRE_DURATION + 1);

		expect(countItem(entity.inventory ?? {}, "stamina")).toBe(STAMINA_CAPACITY);
		expect(entity.worker?.subroutine).toBeUndefined();
		expect(entity.worker?.phaseIndex).toBe(0);
		expect(entity.worker?.state).toBe("walking");
		expect(entity.worker?.kind).toBe("mine");
		expect(entity.worker?.pointIndices.quarry).toBe(pointIndexAfterRest);
		expect(entity.worker?.target).toEqual(
			QUARRY_POINTS[(pointIndexAfterRest ?? 0) % QUARRY_POINTS.length],
		);
	});

	it("does not interrupt a multi-phase cycle mid-way", () => {
		const entity = workerEntity("plant", {
			inventory: { ...createWallet(), stamina: 1 },
		});
		const system = createWorkSystem(makeGameRuntime([entity]));
		system(0.016);
		arrive(entity, WELL_POSITION);
		system(0.016);
		system(WORK_FETCH_WATER_DURATION + 1);
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.farm + 1);
		arrive(entity, BED_POINTS[0]);
		system(0.016);
		system(WORK_DURATION.water + 1);

		expect(countItem(entity.inventory ?? {}, "stamina")).toBe(0);
		expect(countItem(entity.inventory ?? {}, "crop")).toBe(1);
		expect(entity.worker?.subroutine).toBeDefined();
		expect(entity.worker?.target).toEqual(DEFAULT_CAMPFIRE_POSITION);
	});

	it("selects the nearest stamina producer by distance", () => {
		const far = { x: 3000, y: 3000 };
		const near = { x: 200, y: 200 };
		const entity = workerEntity("mine", {
			position: { x: 100, y: 100 },
			inventory: createWallet(),
		});
		const system = createWorkSystem(
			makeGameRuntime([entity], {
				level: makeGameLevel({ campfire: [far, near] }),
			}),
		);

		for (let cycle = 0; cycle < STAMINA_CAPACITY; cycle++) {
			completeCycle(entity, system, WORK_DURATION.mine);
		}

		expect(entity.worker?.target).toEqual(near);
		expect(entity.worker?.subroutine?.targetRef?.kind).toBe("campfire");
	});

	it("uses place data for a custom recipe exchange", () => {
		const customKind = "customMine" as WorkKind;
		const works: WorkCatalog = {
			[customKind]: {
				name: "!customMine",
				aliases: [],
				phases: [
					{
						action: "mine",
						target: "quarry",
						duration: WORK_DURATION.mine,
						interest: 0,
					},
				],
				nextPlace: "quarry",
			},
		};
		const entity = workerEntity(customKind);
		const system = createWorkSystem({ ...makeGameRuntime([entity]), works });

		completeCycle(entity, system, WORK_DURATION.mine);

		expect(countItem(entity.inventory ?? {}, "ore")).toBe(1);
		expect(countItem(entity.inventory ?? {}, "stamina")).toBe(
			STAMINA_CAPACITY - 1,
		);
	});
});
