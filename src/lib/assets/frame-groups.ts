import type { PlayerAction } from "#lib/domain/player-actions.js";

export const FRAME_GROUPS = [
	{
		id: "sheet",
		title: "Все кадры",
		href: "/frames/sheet",
		description: "Полный лист игрока: 6 кадров × 56 анимаций",
	},
	{
		id: "player",
		title: "Игрок",
		href: "/frames/player",
		description: "Боковые клипы idle и walk, зеркалятся по направлению",
	},
	{
		id: "actions",
		title: "Действия",
		href: "/frames/actions",
		description: "Работы игрока по инструментам",
	},
	{
		id: "animals",
		title: "Животные",
		href: "/frames/animals",
		description: "Анимации курицы, коровы, свиньи и овцы",
	},
] as const;

export type FrameGroupId = (typeof FRAME_GROUPS)[number]["id"];

export const ACTION_TOOLS = {
	chop: "Топор",
	mine: "Кирка",
	farm: "Мотыга",
	water: "Лейка",
	fishCast: "Удочка",
	fishPull: "Удочка",
	cook: "Огонь",
} as const satisfies Record<PlayerAction, string>;
