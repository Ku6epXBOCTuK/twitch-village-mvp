import { createServer } from "vite";
import type { ResourceId, WorkSpec } from "../src/lib/domain/catalog.js";

const server = await createServer({
	server: { middlewareMode: true },
	appType: "custom",
	logLevel: "silent",
});

try {
	const { WORKS } = (await server.ssrLoadModule("/src/lib/domain/work.ts")) as {
		WORKS: Record<string, WorkSpec>;
	};
	const { RESOURCE_IDS } = (await server.ssrLoadModule(
		"/src/lib/game/sim/resources.ts",
	)) as { RESOURCE_IDS: readonly ResourceId[] };
	const used = new Set<string>();

	for (const work of Object.values(WORKS)) {
		for (const phase of work.phases) {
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
