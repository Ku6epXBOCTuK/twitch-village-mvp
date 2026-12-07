import { describe, expect, it } from "vitest";
import { JOB_KINDS } from "#lib/domain/jobs.js";
import { JOB_RECIPES } from "../work/recipes.js";

describe("job catalog", () => {
	it("exposes a chat command for every job recipe", () => {
		const catalogKinds = [...JOB_KINDS].sort();
		const recipeKinds = Object.keys(JOB_RECIPES).sort();
		expect(catalogKinds).toEqual(recipeKinds);
	});
});
