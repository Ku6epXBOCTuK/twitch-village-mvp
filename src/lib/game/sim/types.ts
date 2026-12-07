import type { With } from "miniplex";
import type { Position, Size } from "#lib/domain/geometry.js";
import type { ViewerProfile as Viewer } from "#lib/domain/viewer.js";
import type { WorkKind } from "#lib/domain/viewer-state.js";
import type { AnimalKind } from "./animals.js";
import type { Inventory, InventoryEffect } from "./inventory.js";
import type { PlayerAction } from "./player.js";
import type { ResourceId } from "./resources.js";

export type { Position, Size } from "#lib/domain/geometry.js";
export type {
	ViewerIdentity,
	ViewerProfile as Viewer,
} from "#lib/domain/viewer.js";
export type { WorkKind } from "#lib/domain/viewer-state.js";
export type { AnimalKind } from "./animals.js";

export interface ResourceYield {
	readonly resource: ResourceId;
	readonly extractionCost: number;
}

export interface ResourceSourceInstance {
	readonly id: string;
	readonly kind: "well" | "river";
	readonly position: Position;
	readonly yields: readonly ResourceYield[];
}

export interface RestSourceInstance {
	readonly id: string;
	readonly kind: "campfire";
	readonly position: Position;
	readonly duration: number;
}

export interface CookingStationInstance {
	readonly id: string;
	readonly position: Position;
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
	| "resource_source"
	| "rest_source"
	| "campfire"
	| "kitchen"
	| "fishing_spot";

export type DynamicTargetKind = "resource_source" | "rest_source";
export type StaticTargetKind = Exclude<WorkTargetKind, DynamicTargetKind>;
export type WorkPointKind = "bed" | "quarry" | "fishing_spot";
export type WorkPointGroups = Record<WorkPointKind, readonly Position[]>;
export type WorkSurfaceKind = "tree" | "quarry" | "bed" | "fishing_spot";

export interface StaminaEffect {
	restore: "full";
}

export interface WorkPhase {
	action: PlayerAction | "idle";
	target: WorkTargetKind;
	duration: number;
	inventoryEffect?: InventoryEffect;
	carryingEffect?: InventoryEffect;
	staminaEffect?: StaminaEffect;
}

export interface JobRecipe {
	phases: WorkPhase[];
	nextPoint?: WorkPointKind;
	staminaCost?: number;
}

export interface WorkTarget {
	kind: WorkTargetKind;
	position: Position;
	facing?: Position;
	pointIndex?: number;
	claimId?: string;
	sourceId?: string;
}

export interface ResourceSourceTarget extends WorkTarget {
	kind: "resource_source";
	sourceId: string;
	claimId: string;
}

export interface RestSourceTarget extends WorkTarget {
	kind: "rest_source";
	sourceId: string;
}

export interface WorkSubroutine {
	phases: WorkPhase[];
	index: number;
	resume: number;
	targetRef?: WorkTarget;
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
	carrying: Inventory;
	subroutine?: WorkSubroutine;
	stamina: number;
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
