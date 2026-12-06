import { statSync } from "node:fs";
import { resolve } from "node:path";
import { REQUIRED_ASSET_PATHS } from "./manifest.ts";

export function findMissingAssets(staticRoot: string): string[] {
	return REQUIRED_ASSET_PATHS.filter((path) => {
		try {
			return !statSync(resolve(staticRoot, path)).isFile();
		} catch {
			return true;
		}
	});
}

export function assertAssets(staticRoot: string): void {
	const missing = findMissingAssets(staticRoot);
	if (missing.length === 0) return;

	throw new Error(
		`Missing required asset files:\n${missing.map((path) => `  ${path}`).join("\n")}`,
	);
}
