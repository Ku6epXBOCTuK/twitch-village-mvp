import { describe, expect, it } from "vitest";
import { defaultSettings, parseSettings } from "./settings.js";

describe("defaultSettings", () => {
	it("has the default viewer scale", () => {
		expect(defaultSettings().viewerScale).toBe(2);
	});
});

describe("parseSettings", () => {
	it("reads the scale from the url parameter", () => {
		expect(
			parseSettings(new URLSearchParams("viewer_scale=3.5")).viewerScale,
		).toBe(3.5);
	});

	it("clamps the value", () => {
		expect(
			parseSettings(new URLSearchParams("viewer_scale=99")).viewerScale,
		).toBe(6);
		expect(
			parseSettings(new URLSearchParams("viewer_scale=0")).viewerScale,
		).toBe(0.5);
	});

	it("ignores an invalid value", () => {
		expect(
			parseSettings(new URLSearchParams("viewer_scale=abc")).viewerScale,
		).toBe(defaultSettings().viewerScale);
	});

	it("keeps the base when the parameter is absent", () => {
		const base = {
			viewerScale: 4,
			camera: { ...defaultSettings().camera, slot: 9 },
		};
		const parsed = parseSettings(new URLSearchParams(""), base);
		expect(parsed.viewerScale).toBe(4);
		expect(parsed.camera.slot).toBe(9);
	});

	it("reads the camera curve and slot from the url", () => {
		const parsed = parseSettings(
			new URLSearchParams("cam_curve=quadratic&cam_slot=7"),
		);
		expect(parsed.camera.curve).toBe("quadratic");
		expect(parsed.camera.slot).toBe(7);
	});

	it("clamps and ignores invalid camera values", () => {
		const parsed = parseSettings(
			new URLSearchParams("cam_slot=99&cam_min_interest=abc"),
		);
		expect(parsed.camera.slot).toBe(60);
		expect(parsed.camera.minInterest).toBe(
			defaultSettings().camera.minInterest,
		);
	});
});
