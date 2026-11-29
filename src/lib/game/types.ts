import type { With } from "miniplex";
import type { ViewerProfile as Viewer } from "#lib/domain/viewer.js";
import type { AnimalKind } from "./animals.js";
import type { Inventory } from "./inventory.js";
import type { PlayerAction } from "./player.js";
import type { ResourceId } from "./resources.js";

export type {
	ViewerIdentity,
	ViewerProfile as Viewer,
} from "#lib/domain/viewer.js";
export type { AnimalKind } from "./animals.js";
export type { FxParams } from "./fx/types.js";

export interface Position {
	x: number;
	y: number;
}

export interface Size {
	width: number;
	height: number;
}

export interface Walker {
	direction: 1 | -1;
	heading: number;
	speed: number;
	timer: number;
	target?: Position;
}

export type WorkKind = "mine" | "plant" | "chop";
export type WorkTargetKind = "bed" | "quarry" | "tree" | "water" | "campfire";
export type WorkPointKind = "bed" | "quarry";
export type WorkResource = "water" | "log";

export interface WorkPhase {
	action: PlayerAction | "idle";
	target: WorkTargetKind;
	duration: number;
	needs?: { resource: WorkResource; charges?: number };
	carry?: WorkResource;
	consume?: WorkResource;
	reward?: { resource: ResourceId; count: number };
}

export interface JobRecipe {
	phases: WorkPhase[];
	supply: Partial<Record<WorkResource, WorkPhase[]>>;
	nextTarget: "nextBed" | "nextQuarry" | "nextTree";
}

export interface WorkTarget {
	kind: WorkTargetKind;
	position: Position;
	pointIndex?: number;
}

export interface WorkSubroutine {
	phases: WorkPhase[];
	index: number;
	resume: number;
}

export interface Worker {
	kind: WorkKind;
	action: PlayerAction | "idle";
	phaseIndex: number;
	state: "walking" | "working";
	target?: Position;
	targetRef?: WorkTarget;
	pointIndex: number;
	lastTree?: Position;
	carrying: Partial<Record<WorkResource, number>>;
	subroutine?: WorkSubroutine;
	timer: number;
	speed: number;
}

export interface Interest {
	group: string;
	base: number;
	since: number;
	reactions: number;
}

export interface Director {
	focusKey?: string;
	focusEntity?: EffectTarget;
	switchedAt: number;
	slotAt: number;
	history: string[];
	generation: number;
}

interface InnerEntity {
	position: Position;
	size: Size;
	scale: number;
	walker: Walker;
	viewer: Viewer;
	inventory: Inventory;
	animal: AnimalKind;
	worker: Worker;
	interest: Interest;
	director: Director;
}

export type Entity = Partial<InnerEntity>;

export type BodyEntity = With<Entity, "position" | "size" | "scale" | "walker">;
export type ViewerEntity = With<
	Entity,
	"viewer" | "position" | "scale" | "walker"
>;
export type DirectorEntity = With<Entity, "director">;
export type EffectTarget = With<Entity, "position" | "scale">;
