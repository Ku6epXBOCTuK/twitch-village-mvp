import { expect, test } from "vitest";
import {
	PLAYER_ACTION_IDS,
	type PlayerAction,
	WORK_ACTIONS,
} from "#lib/domain/work.js";
import { PLAYER_LAYER_PATHS, PLAYER_SHEET, playerClips } from "./sheets.js";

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

test("every action has one side clip from a single row", () => {
	expect(Object.keys(PLAYER_SHEET.actionClips)).toEqual(PLAYER_ACTION_IDS);
	expectOneRow(PLAYER_SHEET.clips.idle);
	expectOneRow(PLAYER_SHEET.clips.walk);
	for (const action of PLAYER_ACTION_IDS as PlayerAction[]) {
		expectOneRow(PLAYER_SHEET.actionClips[action].frames);
	}
});

test("action clips use the registered rows and tools", () => {
	for (const action of PLAYER_ACTION_IDS) {
		const { row, tools } = WORK_ACTIONS[action].clip;
		const clip = PLAYER_SHEET.actionClips[action];
		expect(clip.frames[0]).toBe(row * PLAYER_SHEET.columns);
		expect(clip.tools).toBe(tools);
	}
	expect(PLAYER_SHEET.actionClips.cook.frames).toEqual(
		PLAYER_SHEET.actionClips.farm.frames,
	);
	expect(PLAYER_SHEET.actionClips.cook.tools).toBe(false);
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
