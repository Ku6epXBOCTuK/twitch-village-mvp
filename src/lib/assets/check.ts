import { statSync } from "node:fs";
import { resolve } from "node:path";
import { REQUIRED_ASSET_PATHS } from "./manifest.js";

export function findMissingAssets(staticRoot: string): string[] {
	return REQUIRED_ASSET_PATHS.filter((path) => {
		try {
			return !statSync(resolve(staticRoot, path)).isFile();
		} catch {
			return true;
		}
	});
}
