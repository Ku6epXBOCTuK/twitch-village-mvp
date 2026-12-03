import { WORK_DURATION, WORK_FETCH_WATER_DURATION } from "../config.js";
import type { ResourceId } from "../resources.js";
import type { JobRecipe, Worker, WorkKind, WorkPhase } from "../types.js";

export const JOB_RECIPES: Record<WorkKind, JobRecipe> = {
	mine: {
		phases: [
			{ action: "mine", target: "quarry", duration: WORK_DURATION.mine },
		],
		supply: {},
		nextTarget: "nextQuarry",
	},
	plant: {
		phases: [
			{ action: "farm", target: "bed", duration: WORK_DURATION.farm },
			{
				action: "water",
				target: "bed",
				duration: WORK_DURATION.water,
				carryingEffect: {
					inputs: [{ resource: "bucket_of_water", count: 1 }],
				},
			},
		],
		supply: {
			bucket_of_water: [
				{
					action: "idle",
					target: "water",
					duration: WORK_FETCH_WATER_DURATION,
					carryingEffect: {
						outputs: [{ resource: "bucket_of_water", count: 1 }],
					},
				},
			],
		},
		nextTarget: "nextBed",
	},
	chop: {
		phases: [
			{
				action: "chop",
				target: "tree",
				duration: WORK_DURATION.chop,
				inventoryEffect: { outputs: [{ resource: "log", count: 1 }] },
			},
		],
		supply: {},
		nextTarget: "nextTree",
	},
	fish: {
		phases: [
			{
				action: "fish",
				target: "fishing_spot",
				duration: WORK_DURATION.fish,
				inventoryEffect: {
					outputs: [{ resource: "raw_fish", count: 1 }],
				},
			},
		],
		supply: {},
		nextTarget: "nextFishingSpot",
	},
};

export function activePhaseOf(worker: Worker): WorkPhase | undefined {
	const phases = worker.subroutine?.phases ?? JOB_RECIPES[worker.kind].phases;
	const index = worker.subroutine?.index ?? worker.phaseIndex;
	return phases[index];
}

export function supplyFor(recipe: JobRecipe, resource: ResourceId) {
	const supply = recipe.supply[resource];
	if (!supply) throw new Error(`no supply phases for resource "${resource}"`);
	return supply;
}
