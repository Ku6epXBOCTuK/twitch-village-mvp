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
					selector: "Literal[value=/^local-assets\\//]",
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
					selector: "Literal[value=/^local-assets\\//]",
					message: "Asset paths must come from the manifest.",
				},
			],
		},
	},
	{
		files: ["src/lib/domain/**/*.ts", "src/lib/features/persistence/**/*.ts"],
		ignores: [
			"**/*.spec.ts",
			"src/lib/features/persistence/remote-game-state-adapter.ts",
			"src/lib/features/persistence/remote-failure.ts",
		],
		rules: {
			"no-restricted-syntax": [
				"error",
				{
					selector: "Literal[value=/^local-assets\\//]",
					message: "Asset paths must come from the manifest.",
				},
				{
					selector: "ThrowStatement",
					message: "Use invariant() or return Failure.",
				},
				{
					selector:
						"CallExpression[callee.object.name='ResultAsync'][callee.property.name='fromPromise']",
					message: "Classify remote failures in the adapter with toFailure().",
				},
			],
			"no-restricted-imports": [
				"error",
				{
					paths: [
						{
							name: "@sveltejs/kit",
							importNames: ["error"],
							message: "HTTP errors belong at the boundary.",
						},
					],
				},
			],
		},
	},
	{
		files: [
			"src/lib/game/sim/**/*.ts",
			"src/lib/game/runtime/**/*.ts",
			"src/lib/game/render/**/*.ts",
			"src/lib/game/effects/**/*.ts",
		],
		ignores: [
			"**/*.spec.ts",
			"src/lib/game/sim/settings.ts",
			"src/lib/game/sim/spawn.ts",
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
					selector: "Literal[value=/^local-assets\\//]",
					message: "Asset paths must come from the manifest.",
				},
				{
					selector: "ThrowStatement",
					message: "Use invariant() or return Failure.",
				},
				{
					selector:
						"CallExpression[callee.object.name='ResultAsync'][callee.property.name='fromPromise']",
					message: "Classify remote failures in the adapter with toFailure().",
				},
			],
			"no-restricted-imports": [
				"error",
				{
					paths: [
						{
							name: "@sveltejs/kit",
							importNames: ["error"],
							message: "HTTP errors belong at the boundary.",
						},
					],
				},
			],
		},
	},
	{
		files: ["src/lib/game/sim/spawn.ts"],
		rules: {
			"no-restricted-syntax": [
				"error",
				{
					selector: "ThrowStatement",
					message: "Use invariant() or return Failure.",
				},
			],
		},
	},
);
