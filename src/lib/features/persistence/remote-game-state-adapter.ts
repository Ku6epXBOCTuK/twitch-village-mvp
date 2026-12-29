import { ResultAsync } from "neverthrow";
import type { PersistedState } from "#lib/domain/persisted-state.js";
import type { Failure } from "#lib/failure.js";
import {
	gameStateLoad,
	gameStateSave,
} from "#lib/features/widget/widget.remote.js";
import type { GameStateTransport } from "./port.js";
import { toFailure } from "./remote-failure.js";

export class RemoteGameStateAdapter implements GameStateTransport {
	load(): ResultAsync<PersistedState, Failure> {
		return ResultAsync.fromPromise(gameStateLoad(), (cause) =>
			toFailure(cause, "load"),
		);
	}

	save(
		state: PersistedState,
		writeId: string,
	): ResultAsync<PersistedState, Failure> {
		return ResultAsync.fromPromise(
			gameStateSave({ ...state, writeId }),
			(cause) => toFailure(cause, "save"),
		);
	}
}
