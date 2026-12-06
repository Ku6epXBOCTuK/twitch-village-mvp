import { createServer } from "vite";
import type { ResourceId } from "../src/lib/game/sim/resources.js";
import type { JobRecipe } from "../src/lib/game/sim/types.js";

const server = await createServer({
	server: { middlewareMode: true },
	appType: "custom",
	logLevel: "silent",
});

try {
	const { JOB_RECIPES } = (await server.ssrLoadModule(
		"/src/lib/game/sim/work/recipes.ts",
	)) as { JOB_RECIPES: Record<string, JobRecipe> };
	const { RESOURCE_IDS } = (await server.ssrLoadModule(
		"/src/lib/game/sim/resources.ts",
	)) as { RESOURCE_IDS: readonly ResourceId[] };
	const used = new Set<string>();

	for (const recipe of Object.values(JOB_RECIPES)) {
		for (const phase of recipe.phases) {
			for (const effect of [phase.inventoryEffect, phase.carryingEffect]) {
				for (const key of ["inputs", "outputs"] as const) {
					for (const stack of effect?.[key] ?? []) {
						used.add(stack.resource);
					}
				}
			}
		}
	}

	const unused = RESOURCE_IDS.filter((resource) => !used.has(resource));
	process.stdout.write(`${unused.length > 0 ? unused.join("\n") : "none"}\n`);
} finally {
	await server.close();
}
