import { workCatalog } from "#lib/domain/work.js";
import type { WorkCatalog, Worker, WorkPhase } from "../types.js";

export function activePhaseOf(
	worker: Worker,
	works: WorkCatalog = workCatalog,
): WorkPhase | undefined {
	const phases = worker.subroutine?.phases ?? works[worker.kind]?.phases;
	const index = worker.subroutine?.index ?? worker.phaseIndex;
	return phases?.[index];
}
