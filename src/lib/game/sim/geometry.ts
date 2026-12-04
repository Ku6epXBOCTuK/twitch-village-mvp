import type { With } from "miniplex";
import { ANIMAL_FRAMES } from "#lib/assets/sheets.js";
import { ANIMAL_SCALE, type AnimalKind } from "./animals.js";
import { VIEWER_HEIGHT, VIEWER_WIDTH } from "./config.js";
import type { BodyEntity, Entity, Position, Size } from "./types.js";

export const VIEWER_BASE_SIZE: Size = {
	width: VIEWER_WIDTH,
	height: VIEWER_HEIGHT,
};

const animalBase: Size = {
	width: ANIMAL_FRAMES.size,
	height: ANIMAL_FRAMES.size,
};

export const ANIMAL_BASE_SIZE: Record<AnimalKind, Size> = {
	chicken: animalBase,
	cow: animalBase,
	pig: animalBase,
	sheep: animalBase,
};

export type BodyShape = With<Entity, "size" | "scale">;

type ScaledEntity = With<Entity, "scale">;

function bodyFrom(base: Size, scale: number): BodyShape {
	return {
		size: { width: base.width * scale, height: base.height * scale },
		scale,
	};
}

export function viewerBody(scale: number): BodyShape {
	return bodyFrom(VIEWER_BASE_SIZE, scale);
}

export function animalBody(kind: AnimalKind): BodyShape {
	return {
		size: { ...ANIMAL_BASE_SIZE[kind] },
		scale: ANIMAL_SCALE,
	};
}

export function physicalSizeOf(entity: ScaledEntity): Size {
	if (entity.animal) {
		return { ...ANIMAL_BASE_SIZE[entity.animal] };
	}
	return bodyFrom(VIEWER_BASE_SIZE, entity.scale).size;
}

export function spriteScaleOf(entity: ScaledEntity): number {
	return entity.scale;
}

export function walkExtent(body: With<Entity, "size">): number {
	return Math.max(body.size.width, body.size.height) / 2;
}

export function anchorEntity(position: Position): BodyEntity {
	return {
		position,
		size: { ...VIEWER_BASE_SIZE },
		scale: 1,
		walker: { direction: 1, heading: 0, speed: 0, timer: 0 },
	};
}
