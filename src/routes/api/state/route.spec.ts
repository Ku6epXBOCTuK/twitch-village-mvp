import { ok } from "neverthrow";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultPersistedState } from "#lib/domain/persisted-state.js";
import { GET, PUT } from "./+server.js";

const repo = {
	load: vi.fn(),
	save: vi.fn(),
};

const state = defaultPersistedState();

function request(body: unknown): Request {
	return new Request("http://localhost/api/state", {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe("state route", () => {
	beforeEach(() => {
		repo.load.mockReset().mockReturnValue(ok(state));
		repo.save.mockReset().mockReturnValue(ok(state));
	});

	it("loads persisted state without checking origin", async () => {
		const response = await GET({
			locals: { gameStateRepo: repo, canWriteViewers: false },
		} as unknown as Parameters<typeof GET>[0]);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual(state);
		expect(repo.load).toHaveBeenCalledOnce();
	});

	it("rejects saves without writer permission", async () => {
		const event = {
			locals: { gameStateRepo: repo, canWriteViewers: false },
			request: request({ ...state, writeId: "write-1" }),
		} as unknown as Parameters<typeof PUT>[0];

		await expect(PUT(event)).rejects.toMatchObject({ status: 401 });
		expect(repo.save).not.toHaveBeenCalled();
	});

	it("rejects malformed save payloads", async () => {
		const event = {
			locals: { gameStateRepo: repo, canWriteViewers: true },
			request: request({ ...state, writeId: "" }),
		} as unknown as Parameters<typeof PUT>[0];

		await expect(PUT(event)).rejects.toMatchObject({ status: 400 });
		expect(repo.save).not.toHaveBeenCalled();
	});

	it("saves state with writer permission", async () => {
		const event = {
			locals: { gameStateRepo: repo, canWriteViewers: true },
			request: request({ ...state, writeId: "write-1" }),
		} as unknown as Parameters<typeof PUT>[0];

		const response = await PUT(event);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual(state);
		expect(repo.save).toHaveBeenCalledWith(state, "write-1");
	});
});
