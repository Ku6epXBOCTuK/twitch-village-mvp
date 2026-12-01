import { ASSETS, type AssetPath } from "#lib/assets/manifest.js";

export const ANIMAL_FRAME_SIZE = 32;
export const ANIMAL_SCALE = 2;
export const ANIMAL_COLUMNS = 2;
export const ANIMAL_FRAME_COUNT = 4;
export const ANIMAL_ANIMATION_SPEED = 0.12;

export const ANIMAL_KINDS = ["chicken", "cow", "pig", "sheep"] as const;
export type AnimalKind = (typeof ANIMAL_KINDS)[number];

export const ANIMAL_PATHS = {
	chicken: ASSETS.animals.chicken,
	cow: ASSETS.animals.cow,
	pig: ASSETS.animals.pig,
	sheep: ASSETS.animals.sheep,
} as const satisfies Record<AnimalKind, AssetPath>;

export function randomAnimalKind(rng: () => number): AnimalKind {
	const index = Math.floor(rng() * ANIMAL_KINDS.length);
	return ANIMAL_KINDS[index] ?? "chicken";
}
