import type { With } from "miniplex";
import type {
	PlaceKind,
	WorkCatalog as WorkCatalogData,
	WorkPhase as WorkPhaseData,
	WorkSpec,
} from "#lib/domain/catalog.js";
import type { Position, Size } from "#lib/domain/geometry.js";
import type { Season } from "#lib/domain/season.js";
import type { ViewerProfile as Viewer } from "#lib/domain/viewer.js";
import type { PlayerAction, WorkKind } from "#lib/domain/work.js";
import type { AnimalKind } from "./animals.js";
import type { Inventory } from "./inventory.js";
import type { TimelineId } from "./timeline-ids.js";

export type { PlaceKind } from "#lib/domain/catalog.js";
export type { Position, Size } from "#lib/domain/geometry.js";
export type {
	ViewerIdentity,
	ViewerProfile as Viewer,
} from "#lib/domain/viewer.js";
export type { PlayerAction, WorkKind } from "#lib/domain/work.js";
export type { AnimalKind } from "./animals.js";

export interface Walker {
	direction: 1 | -1;
	heading: number;
	speed: number;
	timer: number;
	target?: Position;
}

export type WorkPhase = WorkPhaseData<PlayerAction | "idle">;

export type JobRecipe = WorkSpec<PlayerAction | "idle">;

export type WorkCatalog = WorkCatalogData<PlayerAction | "idle">;

export interface WorkTarget {
	kind: PlaceKind;
	position: Position;
	facing?: Position;
	pointIndex?: number;
	claimId?: string;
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
	pointIndices: Partial<Record<PlaceKind, number>>;
	lastClaimId?: string;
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

export interface CameraState {
	center: Position;
	zoom: number;
	pan?: CameraPan;
	zoomTween?: CameraZoom;
	follow?: EffectTarget;
}

export interface TimelineState {
	readonly definitionId: TimelineId;
	readonly target: EffectTarget;
	elapsed: number;
	segment: number;
}

export interface SeasonState {
	current: Season;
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
	timeline: TimelineState;
	season: SeasonState;
}

export type Entity = Partial<InnerEntity>;

export type BodyEntity = With<Entity, "position" | "size" | "scale" | "walker">;
export type ViewerEntity = With<
	Entity,
	"viewer" | "position" | "scale" | "walker"
>;
export type DirectorEntity = With<Entity, "director">;
export type CameraEntity = With<Entity, "camera">;
export type SeasonEntity = With<Entity, "season">;
export type EffectTarget = With<Entity, "position" | "scale">;
