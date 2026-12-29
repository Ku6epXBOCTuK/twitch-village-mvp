import { toHttpError } from "#lib/server/failure-http.js";
import { requireWriter } from "#lib/server/require-writer.js";
import { command, getRequestEvent } from "$app/server";
import { gameStateSaveInput } from "./game-state-input.js";

const getRepo = () => getRequestEvent().locals.gameStateRepo;

export const gameStateLoad = command(async () => {
	const result = getRepo().load();
	if (result.isErr()) throw toHttpError(result.error);
	return result.value;
});

export const gameStateSave = command(
	gameStateSaveInput,
	({ writeId, ...state }) => {
		const denial = requireWriter();
		if (denial) throw toHttpError(denial);
		const result = getRepo().save(state, writeId);
		if (result.isErr()) throw toHttpError(result.error);
		return result.value;
	},
);
