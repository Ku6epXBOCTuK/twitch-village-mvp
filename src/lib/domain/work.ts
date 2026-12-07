import * as v from "valibot";
import type { WorkCatalog } from "./catalog.js";

export const REUSED_ACTION_CLIP = { row: 39, tools: false } as const;

export const WORKS = {
	chop: {
		name: "!chop",
		aliases: ["!рубить"],
		staminaCost: 1,
		phases: [
			{
				action: "chop",
				target: "tree",
				duration: 60,
				interest: 0.35,
				tool: "Топор",
				clip: { row: 33, tools: true },
				inventoryEffect: { outputs: [{ resource: "log", count: 1 }] },
			},
		],
	},
	plant: {
		name: "!plant",
		aliases: ["!сажать"],
		staminaCost: 1,
		nextPoint: "bed",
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
				carryingEffect: {
					inputs: [{ resource: "bucket_of_water", count: 1 }],
				},
			},
		],
	},
	mine: {
		name: "!mine",
		aliases: ["!шахта", "!добывать", "!долбить"],
		staminaCost: 1,
		nextPoint: "quarry",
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
	},
	fish: {
		name: "!fish",
		aliases: ["!рыбалка", "!рыбачить"],
		staminaCost: 1,
		nextPoint: "fishing_spot",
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
				inventoryEffect: {
					outputs: [{ resource: "raw_fish", count: 1 }],
				},
			},
		],
	},
	cook: {
		name: "!cook",
		aliases: ["!готовить", "!жарить"],
		staminaCost: 1,
		phases: [
			{
				action: "cook",
				target: "kitchen",
				duration: 30,
				interest: 0.35,
				tool: "Огонь",
				clip: REUSED_ACTION_CLIP,
				inventoryEffect: {
					inputs: [{ resource: "raw_fish", count: 1 }],
					outputs: [{ resource: "cooked_fish", count: 1 }],
				},
			},
		],
	},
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
