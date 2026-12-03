import { describe, expect, it } from "vitest";
import { JOB_COMMANDS } from "#lib/domain/job-commands.js";
import { JOB_RECIPES } from "../work/recipes.js";

describe("job catalog", () => {
	it("exposes a chat command for every job recipe", () => {
		const catalogKinds = JOB_COMMANDS.map((job) => job.kind).sort();
		const recipeKinds = Object.keys(JOB_RECIPES).sort();
		expect(catalogKinds).toEqual(recipeKinds);
	});
});
