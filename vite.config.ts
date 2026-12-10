import { existsSync } from "node:fs";
import { resolve } from "node:path";
import adapterNode from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import Icons from "unplugin-icons/vite";
import { defineConfig } from "vitest/config";
import { assertAssets } from "./src/lib/assets/check.ts";

export default defineConfig({
	plugins: [
		{
			name: "verify-assets",
			configResolved() {
				const pack = resolve(process.cwd(), "static/local-assets");
				if (process.env.VITEST || !existsSync(pack)) return;
				assertAssets(resolve(process.cwd(), "static"));
			},
		},
		sveltekit({
			adapter: adapterNode({ out: "build-node" }),
			paths: { relative: false },
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
				experimental: { async: true },
			},
			experimental: { remoteFunctions: true },
		}),
		Icons({ compiler: "svelte" }),
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: "./vite.config.ts",
				test: {
					name: "server",
					environment: "node",
					env: { TWITCH_CHANNEL: "test" },
					setupFiles: ["./tests/setup/canvas.ts"],
					include: [
						"src/**/*.{test,spec}.{js,ts}",
						"tests/**/*.{test,spec}.{js,ts}",
					],
					exclude: ["src/**/*.svelte.{test,spec}.{js,ts}"],
				},
			},
		],
	},
});
