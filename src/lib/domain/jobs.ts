import * as v from "valibot";

type JobCommandText = {
	readonly name: string;
	readonly aliases: readonly string[];
};

export const JOBS = {
	chop: { name: "!chop", aliases: ["!рубить"] },
	plant: { name: "!plant", aliases: ["!сажать"] },
	mine: { name: "!mine", aliases: ["!шахта", "!добывать", "!долбить"] },
	fish: { name: "!fish", aliases: ["!рыбалка", "!рыбачить"] },
	cook: { name: "!cook", aliases: ["!готовить", "!жарить"] },
} as const satisfies Record<string, JobCommandText>;

export type WorkKind = keyof typeof JOBS;

export const JOB_KINDS = Object.keys(JOBS) as WorkKind[];

export const workKindSchema = v.picklist(JOB_KINDS);
