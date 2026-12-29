import { expect, test, vi } from "vitest";
import { defaultPersistedState } from "#lib/domain/persisted-state.js";
import {
	storageInvalid,
	storageUnavailable,
	unauthorized,
} from "#lib/failure.js";
import { HttpGameStateAdapter } from "./http-game-state-adapter.js";

const state = defaultPersistedState();
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});

test("loads state from the HTTP route", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => json(state)),
	);
	const adapter = new HttpGameStateAdapter();

	const result = await adapter.load();

	expect(result._unsafeUnwrap()).toEqual(state);
	vi.unstubAllGlobals();
});

test("sends state and writeId to the HTTP route", async () => {
	const fetchMock = vi.fn(async () => json(state));
	vi.stubGlobal("fetch", fetchMock);
	const adapter = new HttpGameStateAdapter();

	const result = await adapter.save(state, "write-1");

	expect(result._unsafeUnwrap()).toEqual(state);
	expect(fetchMock).toHaveBeenCalledWith(
		"/api/state",
		expect.objectContaining({ method: "PUT" }),
	);
	vi.unstubAllGlobals();
});

test("classifies authorization, validation and storage failures", async () => {
	const adapter = new HttpGameStateAdapter();
	const respond = (response: Response) =>
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => response),
		);

	respond(json({ message: "Unauthorized" }, 401));
	expect((await adapter.load())._unsafeUnwrapErr()).toEqual(unauthorized());

	respond(json({ message: "Invalid" }, 400));
	expect((await adapter.load())._unsafeUnwrapErr()).toEqual(
		storageInvalid("load"),
	);

	respond(json({ message: "Unavailable" }, 503));
	expect((await adapter.load())._unsafeUnwrapErr()).toEqual(
		storageUnavailable("load"),
	);

	vi.stubGlobal(
		"fetch",
		vi.fn(async () => json({ broken: true })),
	);
	expect((await adapter.load())._unsafeUnwrapErr()).toEqual(
		storageInvalid("load"),
	);

	vi.unstubAllGlobals();
});
