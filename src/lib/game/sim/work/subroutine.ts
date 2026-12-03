import type { Worker, WorkPhase, WorkTarget } from "../types.js";

export function enterSubroutine(
	worker: Worker,
	phases: WorkPhase[],
	resume: number,
	target: WorkTarget,
): void {
	worker.targetRef = target;
	worker.subroutine = {
		phases,
		index: 0,
		resume,
		targetRef: target,
	};
}
