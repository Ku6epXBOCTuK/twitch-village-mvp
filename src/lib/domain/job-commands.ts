import type { WorkKind } from "./viewer-state.js";

export interface JobCommandDefinition {
	kind: WorkKind;
	name: string;
	aliases: readonly string[];
}

export const JOB_COMMANDS: readonly JobCommandDefinition[] = [
	{ kind: "chop", name: "!chop", aliases: ["!рубить"] },
	{ kind: "plant", name: "!plant", aliases: ["!сажать"] },
	{ kind: "mine", name: "!mine", aliases: ["!шахта", "!добывать", "!долбить"] },
	{ kind: "fish", name: "!fish", aliases: ["!рыбалка", "!рыбачить"] },
	{ kind: "cook", name: "!cook", aliases: ["!готовить", "!жарить"] },
];
