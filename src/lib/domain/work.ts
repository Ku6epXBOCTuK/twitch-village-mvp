import * as v from "valibot";
import type { WorkCatalog } from "./catalog.js";

export const REUSED_ACTION_CLIP = { row: 39, tools: false } as const;

export const WORKS = {
	chop: {
		name: "!chop",
		aliases: ["!рубить"],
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
	},
	plant: {
		name: "!plant",
		aliases: ["!сажать"],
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
	},
	mine: {
		name: "!mine",
		aliases: ["!шахта", "!добывать", "!долбить"],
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
	},
	fish: {
		name: "!fish",
		aliases: ["!рыбалка", "!рыбачить"],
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
	},
	cook: {
		name: "!cook",
		aliases: ["!готовить", "!жарить"],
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
