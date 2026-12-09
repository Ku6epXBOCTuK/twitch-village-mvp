import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadServerConfig } from "./config.js";
import { createServerContext } from "./context.js";

const dir = mkdtempSync(join(tmpdir(), "twivil-server-storage-"));

describe("server storage lifecycle", () => {
	it("creates the database only when a context is initialized", () => {
		const path = join(dir, "created-on-init.db");
		const config = loadServerConfig({
			TWITCH_CHANNEL: "chan",
			SQLITE_PATH: path,
			OVERLAY_TOKEN: undefined,
		});

		expect(existsSync(path)).toBe(false);

		using context = createServerContext(config);
		expect(context.config.dbPath).toBe(path);
		expect(existsSync(path)).toBe(true);
	});
});
