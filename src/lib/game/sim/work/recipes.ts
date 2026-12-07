import { WORK_DURATION } from "../config.js";
import type { JobRecipe, Worker, WorkKind, WorkPhase } from "../types.js";

export const JOB_RECIPES: Record<WorkKind, JobRecipe> = {
	mine: {
		phases: [
			{ action: "mine", target: "quarry", duration: WORK_DURATION.mine },
		],
		nextPoint: "quarry",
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
		nextPoint: "bed",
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
		nextPoint: "fishing_spot",
		staminaCost: 1,
	},
	cook: {
		phases: [
			{
				action: "cook",
				target: "kitchen",
				duration: WORK_DURATION.cook,
				inventoryEffect: {
					inputs: [{ resource: "raw_fish", count: 1 }],
					outputs: [{ resource: "cooked_fish", count: 1 }],
				},
			},
		],
		staminaCost: 1,
	},
};

export function activePhaseOf(worker: Worker): WorkPhase | undefined {
	const phases = worker.subroutine?.phases ?? JOB_RECIPES[worker.kind].phases;
	const index = worker.subroutine?.index ?? worker.phaseIndex;
	return phases[index];
}
