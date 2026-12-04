import { WORK_DURATION } from "../config.js";
import type { JobRecipe, Worker, WorkKind, WorkPhase } from "../types.js";

export const JOB_RECIPES: Record<WorkKind, JobRecipe> = {
	mine: {
		phases: [
			{ action: "mine", target: "quarry", duration: WORK_DURATION.mine },
		],
		nextTarget: "nextQuarry",
		staminaCost: 1,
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
		nextTarget: "nextBed",
		staminaCost: 1,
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
		nextTarget: "nextTree",
		staminaCost: 1,
	},
	fish: {
		phases: [
			{
				action: "fishCast",
				target: "fishing_spot",
				duration: WORK_DURATION.fishCast,
			},
			{
				action: "fishPull",
				target: "fishing_spot",
				duration: WORK_DURATION.fishPull,
				inventoryEffect: {
					outputs: [{ resource: "raw_fish", count: 1 }],
				},
			},
		],
		nextTarget: "nextFishingSpot",
		staminaCost: 1,
	},
};

export function activePhaseOf(worker: Worker): WorkPhase | undefined {
	const phases = worker.subroutine?.phases ?? JOB_RECIPES[worker.kind].phases;
	const index = worker.subroutine?.index ?? worker.phaseIndex;
	return phases[index];
}
