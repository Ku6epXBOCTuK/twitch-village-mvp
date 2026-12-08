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

export type CooldownId = string;

export function isDonorLogin(donors: DonorLookup, login: string): boolean {
	return donors.has(login.toLowerCase());
}
