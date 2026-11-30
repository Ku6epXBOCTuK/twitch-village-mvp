import { resolve } from "node:path";
import adapterNode from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import Icons from "unplugin-icons/vite";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { findMissingAssets } from "./src/lib/assets/check.js";

function checkAssets(): Plugin {
	let root = "";

	return {
		name: "check-assets",
		configResolved(config) {
			root = config.root;
		},
		buildStart() {
			const missing = findMissingAssets(resolve(root, "static"));
			if (missing.length > 0) {
				this.error(
					`Нет файлов:\n${missing.map((path) => `  ${path}`).join("\n")}\n\nСкачай бесплатный пак с https://kenmi-art.itch.io/cute-fantasy-rpg и распакуй его в static/.\nПодробности: README.md, раздел «Ассеты».`,
				);
			}
		},
	};
}

export default defineConfig(({ mode }) => ({
	plugins: [
		checkAssets(),
		sveltekit({
			adapter: adapterNode({ out: "build-node" }),
			...(mode === "production"
				? { paths: { origin: process.env.ORIGIN ?? "http://localhost:45123" } }
				: {}),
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
}));
