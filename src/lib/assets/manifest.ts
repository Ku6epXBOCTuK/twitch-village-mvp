export const ASSETS = {
	player: {
		base: "Cute_Fantasy_Free/Player/Player.png",
		actions: "Cute_Fantasy_Free/Player/Player_Actions.png",
	},
	animals: {
		chicken: "Cute_Fantasy_Free/Animals/Chicken/Chicken.png",
		cow: "Cute_Fantasy_Free/Animals/Cow/Cow.png",
		pig: "Cute_Fantasy_Free/Animals/Pig/Pig.png",
		sheep: "Cute_Fantasy_Free/Animals/Sheep/Sheep.png",
	},
	tiles: {
		grassMiddle: "Cute_Fantasy_Free/Tiles/Grass_Middle.png",
		sandAtlas: "Cute_Fantasy_Free/Tiles/Path_Tile.png",
		sandMiddle: "Cute_Fantasy_Free/Tiles/Path_Middle.png",
		waterAtlas: "Cute_Fantasy_Free/Tiles/Water_Tile.png",
		waterMiddle: "Cute_Fantasy_Free/Tiles/Water_Middle.png",
		beachAtlas: "Cute_Fantasy_Free/Tiles/Beach_Tile.png",
	},
	trees: {
		large: "Cute_Fantasy_Free/Outdoor decoration/Oak_Tree.png",
		small: "Cute_Fantasy_Free/Outdoor decoration/Oak_Tree_Small.png",
	},
	props: {
		bridgeWood: "Cute_Fantasy_Free/Outdoor decoration/Bridge_Wood.png",
	},
} as const;

type Values<T> = T extends unknown ? T[keyof T] : never;

export type AssetPath = Values<(typeof ASSETS)[keyof typeof ASSETS]>;

export const REQUIRED_ASSET_PATHS: readonly AssetPath[] = Object.values(
	ASSETS,
).flatMap((group) => Object.values(group));
