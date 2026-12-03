import type { With } from "miniplex";
import type { ViewerProfile as Viewer } from "#lib/domain/viewer.js";
import type { WorkKind } from "#lib/domain/viewer-state.js";
import type { AnimalKind } from "./animals.js";
import type { Inventory } from "./inventory.js";
import type { PlayerAction } from "./player.js";
import type { ResourceId } from "./resources.js";

export type {
	ViewerIdentity,
	ViewerProfile as Viewer,
} from "#lib/domain/viewer.js";
export type { WorkKind } from "#lib/domain/viewer-state.js";
export type { AnimalKind } from "./animals.js";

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

export type WorkTargetKind =
	| "bed"
	| "quarry"
	| "tree"
	| "water"
	| "campfire"
	| "fishing_spot";
export type WorkPointKind = "bed" | "quarry" | "fishing_spot";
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
	nextTarget: "nextBed" | "nextQuarry" | "nextTree" | "nextFishingSpot";
}

export interface WorkTarget {
	kind: WorkTargetKind;
	position: Position;
	facing?: Position;
	pointIndex?: number;
	claimId?: string;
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
	lastClaimId?: string;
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

export interface CameraPan {
	from: Position;
	target: EffectTarget | "home";
	elapsed: number;
	duration: number;
}

export interface CameraZoom {
	from: number;
	to: number;
	elapsed: number;
	duration: number;
}

export interface CameraFocus {
	target: EffectTarget;
	phase: number;
	elapsed: number;
}

export interface CameraState {
	center: Position;
	zoom: number;
	pan?: CameraPan;
	zoomTween?: CameraZoom;
	follow?: EffectTarget;
	focus?: CameraFocus;
	tracked?: { target?: EffectTarget; generation: number };
}

export interface FocusRequest {
	target: EffectTarget;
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
	camera: CameraState;
	focusRequest: FocusRequest;
}

export type Entity = Partial<InnerEntity>;

export type BodyEntity = With<Entity, "position" | "size" | "scale" | "walker">;
export type ViewerEntity = With<
	Entity,
	"viewer" | "position" | "scale" | "walker"
>;
export type DirectorEntity = With<Entity, "director">;
export type CameraEntity = With<Entity, "camera">;
export type EffectTarget = With<Entity, "position" | "scale">;
