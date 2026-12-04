export const ANIMAL_SCALE = 2;
export const ANIMAL_ANIMATION_SPEED = 0.12;

export const ANIMAL_KINDS = ["chicken", "cow", "pig", "sheep"] as const;
export type AnimalKind = (typeof ANIMAL_KINDS)[number];

export function randomAnimalKind(rng: () => number): AnimalKind {
	const index = Math.floor(rng() * ANIMAL_KINDS.length);
	return ANIMAL_KINDS[index] ?? "chicken";
}
