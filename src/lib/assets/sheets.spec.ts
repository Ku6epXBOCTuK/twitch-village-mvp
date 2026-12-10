import { expect, test } from "vitest";
import { playerClips } from "./sheets.js";

test("front and back views fall back to the side view", () => {
	const side = playerClips("side");
	expect(playerClips("front")).toEqual(side);
	expect(playerClips("back")).toEqual(side);
});
