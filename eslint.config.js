import path from "node:path";
import js from "@eslint/js";
import { defineConfig, includeIgnoreFile } from "eslint/config";
import prettier from "eslint-config-prettier";
import svelte from "eslint-plugin-svelte";
import globals from "globals";
import ts from "typescript-eslint";

const gitignorePath = path.resolve(import.meta.dirname, ".gitignore");

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			"no-undef": "off",
			"no-console": "error",
		},
	},
	{
		files: ["src/lib/logger.ts"],
		rules: {
			"no-console": "off",
		},
	},
	{
		files: ["**/*.svelte", "**/*.svelte.ts", "**/*.svelte.js"],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: [".svelte"],
				parser: ts.parser,
			},
		},
	},
	{
		files: ["src/lib/game/**/*.ts"],
		ignores: [
			"src/lib/game/sim/settings.ts",
			"src/lib/game/sim/spawn.ts",
			"**/*.spec.ts",
		],
		rules: {
			"no-restricted-syntax": [
				"error",
				{
					selector: "MemberExpression[property.name='viewerScale']",
					message:
						"viewerScale is an input to viewer entity construction; read the entity geometry instead.",
				},
				{
					selector: "Literal[value=/^Cute_Fantasy_Free\\//]",
					message: "Asset paths must come from the manifest.",
				},
			],
		},
	},
	{
		files: ["src/**/*.ts", "src/**/*.svelte", "vite.config.ts"],
		ignores: ["src/lib/game/**/*.ts", "src/lib/assets/manifest.ts"],
		rules: {
			"no-restricted-syntax": [
				"error",
				{
					selector: "Literal[value=/^Cute_Fantasy_Free\\//]",
					message: "Asset paths must come from the manifest.",
				},
			],
		},
	},
);
