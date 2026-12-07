export const ASSETS = {
	player: {
		base: "local-assets/Cute_Fantasy/Player/Player_Base/Player_Base_animations.png",
	},
	playerLayers: {
		pants: "local-assets/Cute_Fantasy/Player/Legs/OG_Pants/Pants_1_Blue.png",
		shoes: "local-assets/Cute_Fantasy/Player/Feet/Shoes_1_Brown.png",
		shirt: "local-assets/Cute_Fantasy/Player/Chest/OG_Shirt/Shirt_1_Blue.png",
		hands: "local-assets/Cute_Fantasy/Player/Hands/Hands_1_Bare.png",
		hair: "local-assets/Cute_Fantasy/Player/Head/Hair_1/Hair_1_Brown.png",
	},
	playerTools: {
		under: "local-assets/Cute_Fantasy/Player/Tools/Player_Tool_Under.png",
		top: "local-assets/Cute_Fantasy/Player/Tools/Player_Tool_Top.png",
	},
	animals: {
		chicken: "local-assets/Cute_Fantasy/Animals/Chicken/Chicken_01.png",
		cow: "local-assets/Cute_Fantasy/Animals/Cow/Cow_01.png",
		pig: "local-assets/Cute_Fantasy/Animals/Pig/Pig_01.png",
		sheep: "local-assets/Cute_Fantasy/Animals/Sheep/Sheep_01.png",
	},
	tiles: {
		grassMiddle: "local-assets/Cute_Fantasy/Tiles/Grass/Grass_1_Middle.png",
		sandAtlas: "local-assets/Cute_Fantasy/Tiles/Grass/Grass_Tiles_1.png",
		sandMiddle: "local-assets/Cute_Fantasy/Tiles/Grass/Path_Middle.png",
		sandDecor: "local-assets/Cute_Fantasy/Tiles/Grass/Path_Decoration.png",
		waterAtlas: "local-assets/Cute_Fantasy/Tiles/Water/Water_Tile_1.png",
		waterMiddle: "local-assets/Cute_Fantasy/Tiles/Water/Water_Middle.png",
		waterDecor: "local-assets/Cute_Fantasy/Tiles/Water/Water_Decoration.png",
		beachAtlas: "local-assets/Cute_Fantasy/Tiles/Beach/Beach_Tiles.png",
	},
	trees: {
		large: "local-assets/Cute_Fantasy/Trees/Big_Oak_Tree.png",
		small: "local-assets/Cute_Fantasy/Trees/Medium_Oak_Tree.png",
	},
	props: {
		bridgeWood: "local-assets/Cute_Fantasy/Tiles/Bridge/Bridge_Wood.png",
		well: "local-assets/Cute_Fantasy/Outdoor decoration/Well.png",
		farmSoil: "local-assets/Cute_Fantasy/Tiles/FarmLand/FarmLand_Tile.png",
		ore: "local-assets/Cute_Fantasy/Outdoor decoration/Ores.png",
		fireplaces:
			"local-assets/Cute_Fantasy/Buildings/House_Decor/Fireplaces.png",
	},
} as const;

type Values<T> = T extends unknown ? T[keyof T] : never;

export type AssetPath = Values<(typeof ASSETS)[keyof typeof ASSETS]>;

export const REQUIRED_ASSET_PATHS: readonly AssetPath[] = [
	...new Set(Object.values(ASSETS).flatMap((group) => Object.values(group))),
];
