import { error } from "@sveltejs/kit";
import { dev } from "$app/env";

export function requireDev(): void {
	if (!dev) error(404, "Not found");
}

export function devOnlyLoad(): void {
	requireDev();
}
