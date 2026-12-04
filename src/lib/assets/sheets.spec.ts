import { expect, test } from "vitest";
import {
	PLAYER_FISH_PHASES,
	PLAYER_LAYER_PATHS,
	PLAYER_SHEET,
	playerClips,
	type PlayerAction,
} from "./sheets.js";

const expectOneRow = (frames: readonly number[]) => {
	expect(frames.length).toBeGreaterThan(1);
	const row = Math.floor(frames[0] / PLAYER_SHEET.columns);
	for (const [i, frame] of frames.entries()) {
		expect(Math.floor(frame / PLAYER_SHEET.columns)).toBe(row);
		expect(frame).toBeLessThan(PLAYER_SHEET.columns * PLAYER_SHEET.rows);
		if (i > 0) expect(frame - frames[i - 1]).toBe(1);
	}
};

test("player frames use the full sheet cell", () => {
	expect(PLAYER_SHEET.frameSize).toBe(PLAYER_SHEET.stride);
	expect(PLAYER_SHEET.inset).toBe(0);
});

test("side clips play frames of one animation row", () => {
	expectOneRow(PLAYER_SHEET.clips.idle);
	expectOneRow(PLAYER_SHEET.clips.walk);
	for (const action of Object.keys(
		PLAYER_SHEET.actionClips,
	) as PlayerAction[]) {
		if (action === "fish") continue;
		expectOneRow(PLAYER_SHEET.actionClips[action].frames);
	}
});

test("fishing has two separate animations", () => {
	const [cast, pull] = PLAYER_FISH_PHASES;
	expect(cast.id).toBe("cast");
	expect(pull.id).toBe("pull");
	expectOneRow(cast.frames);
	expectOneRow(pull.frames);
	expect(cast.frames[0]).not.toBe(pull.frames[0]);
	expect(PLAYER_SHEET.actionClips.fish.frames).toEqual(cast.frames);
});

test("front and back views fall back to the side view", () => {
	const side = playerClips("side");
	expect(playerClips("front")).toEqual(side);
	expect(playerClips("back")).toEqual(side);
});

test("outfit layers are wrapped by tool layers", () => {
	expect(PLAYER_LAYER_PATHS.outfit[0]).toBe(PLAYER_SHEET.path);
	expect(PLAYER_LAYER_PATHS.underTool).not.toBe(PLAYER_LAYER_PATHS.overTool);
	expect(PLAYER_LAYER_PATHS.outfit).not.toContain(PLAYER_LAYER_PATHS.underTool);
	expect(PLAYER_LAYER_PATHS.outfit).not.toContain(PLAYER_LAYER_PATHS.overTool);
});
