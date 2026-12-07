import type { DonorLookup } from "./donors.js";

export type CooldownScope = "global" | "user";

export interface CooldownPolicy {
	readonly scope: CooldownScope;
	readonly durationMs: number;
	readonly exemptMods?: boolean;
}

export interface CooldownCheck {
	readonly ok: boolean;
	readonly remainingMs: number;
}

export interface CommandGate {
	tryAcquire(
		id: CooldownId,
		policy: CooldownPolicy,
		userId: string,
		isMod: boolean,
	): CooldownCheck;
}

export const COOLDOWNS = {
	"me:user": {
		scope: "user",
		durationMs: 30 * 60_000,
		exemptMods: true,
	},
	"react:user": {
		scope: "user",
		durationMs: 3_000,
		exemptMods: false,
	},
} as const satisfies Record<string, CooldownPolicy>;

export type CooldownId = keyof typeof COOLDOWNS;

export function isDonorLogin(donors: DonorLookup, login: string): boolean {
	return donors.has(login.toLowerCase());
}
