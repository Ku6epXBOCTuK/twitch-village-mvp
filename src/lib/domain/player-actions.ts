export const PLAYER_ACTIONS = {
	chop: { duration: 60, interest: 0.35 },
	mine: { duration: 60, interest: 0.5 },
	farm: { duration: 30, interest: 0.3 },
	water: { duration: 30, interest: 0.2 },
	fishCast: { duration: 20, interest: 0.35 },
	fishPull: { duration: 25, interest: 0.35 },
	cook: { duration: 30, interest: 0.35 },
} as const;

export type PlayerAction = keyof typeof PLAYER_ACTIONS;

export const PLAYER_ACTION_IDS = Object.keys(PLAYER_ACTIONS) as PlayerAction[];
