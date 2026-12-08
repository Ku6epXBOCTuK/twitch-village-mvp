import { error } from "@sveltejs/kit";
import { dev } from "$app/env";

export function requireDev(): void {
	if (!dev) error(404, "Not found", { code: "route.not-found" });
}

export function devOnlyLoad(): void {
	requireDev();
}
