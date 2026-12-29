import type { Result } from "neverthrow";
import type { Failure } from "#lib/failure.js";
import type { PersistedState } from "./persisted-state.js";

export interface GameStateRepo {
	load(): Result<PersistedState, Failure>;
	save(
		state: PersistedState,
		writeId?: string,
	): Result<PersistedState, Failure>;
}
