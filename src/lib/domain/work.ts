import * as v from "valibot";
import type { WorkCatalog } from "./catalog.js";
import type { ChatCommandSpec } from "./chat-command.js";

export const REUSED_ACTION_CLIP = { row: 39, tools: false } as const;

type JobEffect<K extends string> = { readonly kind: "job"; readonly work: K };

export function jobCommand<K extends string, const T extends object>(
	id: K,
	data: T & {
		readonly names: readonly string[];
		readonly usage: string;
		readonly aliasUsage: string;
		readonly description: string;
	},
) {
	const effectSchema = v.object({
		kind: v.literal("job"),
		work: v.literal(id),
	});
	return {
		...data,
		target: "viewer" as const,
		effectKind: "job" as const,
		effectSchema,
		resolve: () => ({ kind: "job" as const, work: id }),
	} satisfies ChatCommandSpec<JobEffect<K>, typeof effectSchema>;
}

export const WORKS = {
	chop: jobCommand("chop", {
		names: ["!chop", "!рубить"],
		usage: "!chop",
		aliasUsage: "!рубить",
		description: "зритель рубит деревья",
		phases: [
			{
				action: "chop",
				target: "tree",
				duration: 60,
				interest: 0.35,
				tool: "Топор",
				clip: { row: 33, tools: true },
			},
		],
	}),
	plant: jobCommand("plant", {
		names: ["!plant", "!сажать"],
		usage: "!plant",
		aliasUsage: "!сажать",
		description: "зритель сажает растения",
		nextPlace: "bed",
		phases: [
			{
				action: "farm",
				target: "bed",
				duration: 30,
				interest: 0.3,
				tool: "Мотыга",
				clip: { row: 39, tools: true },
			},
			{
				action: "water",
				target: "bed",
				duration: 30,
				interest: 0.2,
				tool: "Лейка",
				clip: { row: 42, tools: true },
			},
		],
	}),
	mine: jobCommand("mine", {
		names: ["!mine", "!шахта", "!добывать", "!долбить"],
		usage: "!mine",
		aliasUsage: "!шахта",
		description: "зритель добывает камни и руду",
		nextPlace: "quarry",
		phases: [
			{
				action: "mine",
				target: "quarry",
				duration: 60,
				interest: 0.5,
				tool: "Кирка",
				clip: { row: 36, tools: true },
			},
		],
	}),
	fish: jobCommand("fish", {
		names: ["!fish", "!рыбалка", "!рыбачить"],
		usage: "!fish",
		aliasUsage: "!рыбалка",
		description: "зритель ловит рыбу",
		nextPlace: "fishing_spot",
		phases: [
			{
				action: "fishCast",
				target: "fishing_spot",
				duration: 20,
				interest: 0.35,
				tool: "Удочка",
				clip: { row: 45, tools: true },
			},
			{
				action: "fishPull",
				target: "fishing_spot",
				duration: 25,
				interest: 0.35,
				tool: "Удочка",
				clip: { row: 48, tools: true },
			},
		],
	}),
	cook: jobCommand("cook", {
		names: ["!cook", "!готовить", "!жарить"],
		usage: "!cook",
		aliasUsage: "!готовить",
		description: "зритель готовит рыбу",
		phases: [
			{
				action: "cook",
				target: "kitchen",
				duration: 30,
				interest: 0.35,
				tool: "Огонь",
				clip: REUSED_ACTION_CLIP,
			},
		],
	}),
} as const;

export type WorkKind = keyof typeof WORKS;

export const WORK_KINDS = Object.keys(WORKS) as WorkKind[];

export const workKindSchema = v.picklist(WORK_KINDS);

type RegisteredPhase = (typeof WORKS)[WorkKind]["phases"][number];

export type WorkActions = {
	[P in RegisteredPhase as P["action"]]: P;
};

export type PlayerAction = keyof WorkActions;

export const WORK_ACTIONS = Object.fromEntries(
	WORK_KINDS.flatMap((kind) =>
		WORKS[kind].phases.map((phase) => [phase.action, phase]),
	),
) as WorkActions;

export const PLAYER_ACTION_IDS = Object.keys(WORK_ACTIONS) as PlayerAction[];

export const workCatalog: WorkCatalog<PlayerAction | "idle"> = WORKS;
