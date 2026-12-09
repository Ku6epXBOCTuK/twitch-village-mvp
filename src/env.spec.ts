import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { variables } from "./env.js";

describe("environment schema", () => {
	it("requires a non-empty channel", () => {
		const schema = variables.TWITCH_CHANNEL.schema;
		expect(v.safeParse(schema, undefined).success).toBe(false);
		expect(v.safeParse(schema, "   ").success).toBe(false);
		expect(v.parse(schema, " chan ")).toBe("chan");
	});

	it("defaults the sqlite path and trims an explicit value", () => {
		const schema = variables.SQLITE_PATH.schema;
		expect(v.parse(schema, undefined)).toBe("data/app.db");
		expect(v.parse(schema, " tmp/app.db ")).toBe("tmp/app.db");
	});

	it("normalizes an optional token", () => {
		const schema = variables.OVERLAY_TOKEN.schema;
		expect(v.parse(schema, undefined)).toBeUndefined();
		expect(v.parse(schema, " secret ")).toBe("secret");
		expect(v.safeParse(schema, "   ").success).toBe(false);
	});
});
