import { createServer } from "vite";
import { afterAll, beforeAll, expect, it } from "vitest";

let server: Awaited<ReturnType<typeof createServer>>;
let origin: string;
let previousDebugRoutes: string | undefined;

beforeAll(async () => {
	previousDebugRoutes = process.env.DEBUG_ROUTES;
	process.env.DEBUG_ROUTES = "1";
	server = await createServer({
		configFile: "vite.config.ts",
		server: { host: "127.0.0.1", port: 0 },
	});
	await server.listen();
	const address = server.httpServer?.address();
	if (!address || typeof address === "string") {
		throw new Error("Vite did not bind to a TCP port; check the server log");
	}
	origin = `http://127.0.0.1:${address.port}`;
}, 30000);

afterAll(async () => {
	await server.close();
	if (previousDebugRoutes === undefined) {
		delete process.env.DEBUG_ROUTES;
	} else {
		process.env.DEBUG_ROUTES = previousDebugRoutes;
	}
});

it("serves nested debug pages with absolute asset URLs", async () => {
	const response = await fetch(`${origin}/tiles/maps`);
	const html = await response.text();

	expect(response.status).toBe(200);
	expect(html).toContain("url(&quot;/local-assets/");
	expect(html).not.toMatch(/url\(&quot;\.\.?\/local-assets\//);
	expect(html).toContain('href="/favicon.svg"');
}, 30000);
