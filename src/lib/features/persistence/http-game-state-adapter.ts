import { errAsync, okAsync, ResultAsync } from "neverthrow";
import {
	parsePersistedState,
	type PersistedState,
} from "#lib/domain/persisted-state.js";
import {
	type Failure,
	storageInvalid,
	storageUnavailable,
	type StorageOperation,
} from "#lib/failure.js";
import { toFailure } from "./http-failure.js";
import type { GameStateTransport } from "./port.js";

const STATE_URL = "/api/state";

function readBody(
	response: Response,
	operation: StorageOperation,
): ResultAsync<PersistedState, Failure> {
	if (!response.ok) return errAsync(toFailure(response, operation));
	return ResultAsync.fromPromise(response.json(), () =>
		storageInvalid(operation),
	).andThen((body) => {
		const state = parsePersistedState(body);
		return state ? okAsync(state) : errAsync(storageInvalid(operation));
	});
}

export class HttpGameStateAdapter implements GameStateTransport {
	load(): ResultAsync<PersistedState, Failure> {
		return ResultAsync.fromPromise(
			fetch(STATE_URL, { headers: { Accept: "application/json" } }),
			() => storageUnavailable("load"),
		).andThen((response) => readBody(response, "load"));
	}

	save(
		state: PersistedState,
		writeId: string,
	): ResultAsync<PersistedState, Failure> {
		return ResultAsync.fromPromise(
			fetch(STATE_URL, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json",
				},
				body: JSON.stringify({ ...state, writeId }),
			}),
			() => storageUnavailable("save"),
		).andThen((response) => readBody(response, "save"));
	}
}
