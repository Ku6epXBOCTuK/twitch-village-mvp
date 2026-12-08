import { ok } from "neverthrow";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
	locals: {
		canWriteViewers: false,
		viewersRepo: {
			load: vi.fn(),
			upsert: vi.fn(),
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

import { viewersSave } from "./widget.remote.js";

const save = viewersSave as unknown as (input: {
	viewers: unknown[];
	writeId: string;
}) => Promise<void>;

describe("viewersSave writer guard", () => {
	beforeEach(() => {
		state.locals.canWriteViewers = false;
		state.locals.viewersRepo.upsert.mockClear();
		state.locals.viewersRepo.upsert.mockReturnValue(ok([]));
	});

	it("does not change profiles without permission", async () => {
		await expect(
			save({ viewers: [], writeId: "write-1" }),
		).rejects.toMatchObject({
			status: 401,
		});
		expect(state.locals.viewersRepo.upsert).not.toHaveBeenCalled();
	});

	it("saves profiles with permission", async () => {
		state.locals.canWriteViewers = true;

		await save({ viewers: [], writeId: "write-1" });

		expect(state.locals.viewersRepo.upsert).toHaveBeenCalledWith([], "write-1");
	});
});
