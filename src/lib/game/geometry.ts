import { ANIMAL_FRAME_SIZE, ANIMAL_SCALE, type AnimalKind } from "./animals.js";
import { VIEWER_HEIGHT, VIEWER_WIDTH } from "./config.js";
import type { Entity, Position, Size } from "./types.js";

export const VIEWER_BASE_SIZE: Size = {
	width: VIEWER_WIDTH,
	height: VIEWER_HEIGHT,
};

const animalBase: Size = {
	width: ANIMAL_FRAME_SIZE,
	height: ANIMAL_FRAME_SIZE,
};

export const ANIMAL_BASE_SIZE: Record<AnimalKind, Size> = {
	chicken: animalBase,
	cow: animalBase,
	pig: animalBase,
	sheep: animalBase,
};

function bodyFrom(base: Size, scale: number): Pick<Entity, "size" | "scale"> {
	return {
		size: { width: base.width * scale, height: base.height * scale },
		scale,
	};
}

export function viewerBody(scale: number): Pick<Entity, "size" | "scale"> {
	return bodyFrom(VIEWER_BASE_SIZE, scale);
}

export function animalBody(kind: AnimalKind): Pick<Entity, "size" | "scale"> {
	return {
		size: { ...ANIMAL_BASE_SIZE[kind] },
		scale: ANIMAL_SCALE,
	};
}

export function physicalSizeOf(entity: Entity): Size {
	if (entity.animal) {
		return { ...ANIMAL_BASE_SIZE[entity.animal] };
	}
	return bodyFrom(VIEWER_BASE_SIZE, entity.scale).size;
}

export function spriteScaleOf(entity: Entity): number {
	return entity.scale;
}

export function walkExtent(body: Pick<Entity, "size">): number {
	return Math.max(body.size.width, body.size.height) / 2;
}

export function anchorEntity(position: Position): Entity {
	return {
		position,
		size: { ...VIEWER_BASE_SIZE },
		scale: 1,
		walker: { direction: 1, heading: 0, speed: 0, timer: 0 },
	};
}
