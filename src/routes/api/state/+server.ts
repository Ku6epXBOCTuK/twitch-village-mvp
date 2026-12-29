import { json } from "@sveltejs/kit";
import * as v from "valibot";
import { persistedStateInputSchema } from "#lib/domain/persisted-state.js";
import { storageInvalid, unauthorized } from "#lib/failure.js";
import { toHttpError } from "#lib/server/failure-http.js";
import type { RequestHandler } from "./$types.js";

const saveInput = v.strictObject({
	...persistedStateInputSchema.entries,
	writeId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
});

export const GET: RequestHandler = ({ locals }) => {
	const result = locals.gameStateRepo.load();
	if (result.isErr()) throw toHttpError(result.error);
	return json(result.value);
};

export const PUT: RequestHandler = async ({ locals, request }) => {
	if (!locals.canWriteViewers) throw toHttpError(unauthorized());
	const body: unknown = await request.json();
	const parsed = v.safeParse(saveInput, body);
	if (!parsed.success) throw toHttpError(storageInvalid("save"));
	const { writeId, ...state } = parsed.output;
	const result = locals.gameStateRepo.save(state, writeId);
	if (result.isErr()) throw toHttpError(result.error);
	return json(result.value);
};
