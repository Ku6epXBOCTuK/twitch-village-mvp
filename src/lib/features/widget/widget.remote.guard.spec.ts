import { ok } from "neverthrow";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
	locals: {
		canWriteViewers: false,
		gameStateRepo: {
			load: vi.fn(),
			save: vi.fn(),
		},
	},
}));

vi.mock("$app/server", () => ({
	command: (schemaOrFn: unknown, maybeFn?: unknown) => {
		const fn = (maybeFn ?? schemaOrFn) as (arg?: unknown) => unknown;
		const wrapper = (arg?: unknown) => Promise.resolve().then(() => fn(arg));
		Object.defineProperty(wrapper, "__", {
			value: { type: "command", id: "", name: "" },
		});
		return wrapper;
	},
	getRequestEvent: () => ({ locals: state.locals }),
}));

import { gameStateSave } from "./widget.remote.js";

const save = gameStateSave as unknown as (input: {
	version: number;
	season: { current: "summer" | "winter" };
	viewers: unknown[];
	writeId: string;
}) => Promise<void>;

const input = {
	version: 1,
	season: { current: "winter" as const },
	viewers: [],
	writeId: "write-1",
};

describe("gameStateSave writer guard", () => {
	beforeEach(() => {
		state.locals.canWriteViewers = false;
		state.locals.gameStateRepo.save.mockClear();
		state.locals.gameStateRepo.save.mockReturnValue(ok(input));
	});

	it("does not change game state without permission", async () => {
		await expect(save(input)).rejects.toMatchObject({
			status: 401,
		});
		expect(state.locals.gameStateRepo.save).not.toHaveBeenCalled();
	});

	it("saves game state with permission", async () => {
		state.locals.canWriteViewers = true;

		await save(input);

		expect(state.locals.gameStateRepo.save).toHaveBeenCalledWith(
			{ version: 1, season: { current: "winter" }, viewers: [] },
			"write-1",
		);
	});
});
