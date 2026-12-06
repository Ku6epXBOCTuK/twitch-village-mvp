import { defineEnvVars } from "@sveltejs/kit/env";
import * as v from "valibot";
import { building } from "$app/env";

export const variables = defineEnvVars({
	TWITCH_CHANNEL: {
		description: "Twitch channel name without #",
		schema: building
			? v.optional(v.pipe(v.string(), v.trim(), v.minLength(1)), "build")
			: v.pipe(
					v.string("TWITCH_CHANNEL is required"),
					v.trim(),
					v.minLength(
						1,
						"TWITCH_CHANNEL is required. Set it in .env or process environment.",
					),
				),
	},
	SQLITE_PATH: {
		description: "Path to SQLite database file",
		schema: v.optional(
			v.pipe(v.string(), v.trim(), v.minLength(1)),
			"data/app.db",
		),
	},
	OVERLAY_TOKEN: {
		description:
			"Shared token that authorizes viewer profile writes when the overlay is published",
		schema: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1))),
	},
	TWITCH_DONORS: {
		description: "Comma-separated Twitch logins allowed to use donor commands",
		schema: v.optional(v.pipe(v.string(), v.trim())),
	},
});
