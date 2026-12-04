export const ASSETS = {
	player: {
		base: "local-assets/Cute_Fantasy_Free/Player/Player.png",
		actions: "local-assets/Cute_Fantasy_Free/Player/Player_Actions.png",
	},
	animals: {
		chicken: "local-assets/Cute_Fantasy_Free/Animals/Chicken/Chicken.png",
		cow: "local-assets/Cute_Fantasy_Free/Animals/Cow/Cow.png",
		pig: "local-assets/Cute_Fantasy_Free/Animals/Pig/Pig.png",
		sheep: "local-assets/Cute_Fantasy_Free/Animals/Sheep/Sheep.png",
	},
	tiles: {
		grassMiddle: "local-assets/Cute_Fantasy_Free/Tiles/Grass_Middle.png",
		sandAtlas: "local-assets/Cute_Fantasy_Free/Tiles/Path_Tile.png",
		sandMiddle: "local-assets/Cute_Fantasy_Free/Tiles/Path_Middle.png",
		waterAtlas: "local-assets/Cute_Fantasy_Free/Tiles/Water_Tile.png",
		waterMiddle: "local-assets/Cute_Fantasy_Free/Tiles/Water_Middle.png",
		beachAtlas: "local-assets/Cute_Fantasy_Free/Tiles/Beach_Tile.png",
	},
	trees: {
		large: "local-assets/Cute_Fantasy_Free/Outdoor decoration/Oak_Tree.png",
		small:
			"local-assets/Cute_Fantasy_Free/Outdoor decoration/Oak_Tree_Small.png",
	},
	props: {
		bridgeWood:
			"local-assets/Cute_Fantasy_Free/Outdoor decoration/Bridge_Wood.png",
	},
} as const;

type Values<T> = T extends unknown ? T[keyof T] : never;

export type AssetPath = Values<(typeof ASSETS)[keyof typeof ASSETS]>;

export const REQUIRED_ASSET_PATHS: readonly AssetPath[] = Object.values(
	ASSETS,
).flatMap((group) => Object.values(group));
