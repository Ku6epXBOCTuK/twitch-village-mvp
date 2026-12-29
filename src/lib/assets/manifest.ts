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
		winterGrass:
			"local-assets/Cute_Fantasy_Christmass/Decorations/Christmass_Grass.png",
		sandAtlas: "local-assets/Cute_Fantasy/Tiles/Grass/Grass_Tiles_1.png",
		sandMiddle: "local-assets/Cute_Fantasy/Tiles/Grass/Path_Middle.png",
		sandDecor: "local-assets/Cute_Fantasy/Tiles/Grass/Path_Decoration.png",
		waterAtlas: "local-assets/Cute_Fantasy/Tiles/Water/Water_Tile_1.png",
		waterMiddle: "local-assets/Cute_Fantasy/Tiles/Water/Water_Middle.png",
		waterDecor: "local-assets/Cute_Fantasy/Tiles/Water/Water_Decoration.png",
		beachAtlas: "local-assets/Cute_Fantasy/Tiles/Beach/Beach_Tiles.png",
	},
	winterDecor: {
		decor: "local-assets/Cute_Fantasy_Christmass/Decorations/Decor.png",
		gingerbreadHouse:
			"local-assets/Cute_Fantasy_Christmass/Decorations/Gingerbread_House.png",
	},
} as const;

export const PLACE_VISUALS = {
	tree: {
		frames: [
			{
				path: "local-assets/Cute_Fantasy/Trees/Big_Oak_Tree.png",
				x: 64,
				y: 0,
				width: 64,
				height: 80,
				scale: 1,
			},
			{
				path: "local-assets/Cute_Fantasy/Trees/Medium_Oak_Tree.png",
				x: 32,
				y: 0,
				width: 32,
				height: 48,
				scale: 1,
			},
			{
				path: "local-assets/Cute_Fantasy/Trees/Medium_Oak_Tree.png",
				x: 64,
				y: 0,
				width: 32,
				height: 48,
				scale: 1,
			},
		],
	},
	quarry: {
		frames: [
			{
				path: "local-assets/Cute_Fantasy/Outdoor decoration/Ores.png",
				x: 0,
				y: 0,
				width: 16,
				height: 16,
				scale: 1,
			},
			{
				path: "local-assets/Cute_Fantasy/Outdoor decoration/Ores.png",
				x: 0,
				y: 16,
				width: 16,
				height: 16,
				scale: 1,
			},
			{
				path: "local-assets/Cute_Fantasy/Outdoor decoration/Ores.png",
				x: 0,
				y: 32,
				width: 16,
				height: 16,
				scale: 1,
			},
		],
	},
	bed: {
		frames: [
			{
				path: "local-assets/Cute_Fantasy/Tiles/FarmLand/FarmLand_Tile.png",
				x: 0,
				y: 0,
				width: 16,
				height: 16,
				scale: 1,
			},
		],
	},
	fishing_spot: {
		frames: [
			{ path: "local-assets/Cute_Fantasy/Tiles/Bridge/Bridge_Wood.png" },
		],
	},
	well: {
		frames: [{ path: "local-assets/Cute_Fantasy/Outdoor decoration/Well.png" }],
	},
	river: { frames: [] },
	campfire: { frames: [] },
	kitchen: {
		frames: [
			{
				path: "local-assets/Cute_Fantasy/Buildings/House_Decor/Fireplaces.png",
				x: 0,
				y: 0,
				width: 32,
				height: 48,
				scale: 1,
			},
		],
	},
} as const;

export const SEASON_PLACE_VISUAL_OVERRIDES = {
	summer: {},
	winter: {
		campfire: {
			frames: [
				{
					path: "local-assets/Cute_Fantasy_Christmass/Decorations/Decor.png",
					x: 68,
					y: 4,
					width: 24,
					height: 40,
					scale: 2,
				},
			],
		},
	},
} as const;

type Values<T> = T extends unknown ? T[keyof T] : never;

type VisualFrames =
	| (typeof PLACE_VISUALS)[keyof typeof PLACE_VISUALS]["frames"]
	| Values<
			(typeof SEASON_PLACE_VISUAL_OVERRIDES)[keyof typeof SEASON_PLACE_VISUAL_OVERRIDES]
	  >["frames"];

export type AssetPath =
	| Values<(typeof ASSETS)[keyof typeof ASSETS]>
	| VisualFrames[number]["path"];

export const PLACE_FRAME_PATHS: readonly AssetPath[] = [
	...new Set([
		...Object.values(PLACE_VISUALS).flatMap((visual) =>
			visual.frames.map((frame) => frame.path),
		),
		...Object.values(SEASON_PLACE_VISUAL_OVERRIDES).flatMap((overrides) =>
			Object.values(overrides).flatMap((visual) =>
				visual.frames.map((frame) => frame.path),
			),
		),
	]),
];

export const REQUIRED_ASSET_PATHS: readonly AssetPath[] = [
	...new Set([
		...Object.values(ASSETS).flatMap((group) => Object.values(group)),
		...PLACE_FRAME_PATHS,
	]),
];
