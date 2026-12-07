import { describe, expect, it } from "vitest";
import { parseDonorLogin } from "./donors.js";

describe("donor logins", () => {
	it("normalizes case and surrounding whitespace", () => {
		expect(parseDonorLogin(" Alice ")).toBe("alice");
		expect(parseDonorLogin("BOB")).toBe("bob");
	});

	it("rejects empty and multi-word logins", () => {
		expect(parseDonorLogin("   ")).toBeNull();
		expect(parseDonorLogin("alice bob")).toBeNull();
	});
});
