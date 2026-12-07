import { createServer } from "vite";
import type { PlaceSpec, ResourceId } from "../src/lib/domain/catalog.js";

const server = await createServer({
	server: { middlewareMode: true },
	appType: "custom",
	logLevel: "silent",
});

try {
	const { RESOURCE_IDS, PLACE_SPECS } = (await server.ssrLoadModule(
		"/src/lib/domain/catalog.ts",
	)) as {
		RESOURCE_IDS: readonly ResourceId[];
		PLACE_SPECS: Record<string, PlaceSpec>;
	};
	const used = new Set<string>();

	for (const spec of Object.values(PLACE_SPECS)) {
		for (const stack of spec.consumes) used.add(stack.resource);
	}

	const unused = RESOURCE_IDS.filter((resource) => !used.has(resource));
	process.stdout.write(`${unused.length > 0 ? unused.join("\n") : "none"}\n`);
} finally {
	await server.close();
}
