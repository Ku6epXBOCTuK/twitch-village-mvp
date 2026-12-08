import { error } from "@sveltejs/kit";
import { DEBUG_ROUTES } from "$app/env/private";
import type { LayoutServerLoad } from "./$types.js";

export const load: LayoutServerLoad = () => {
	if (DEBUG_ROUTES !== "1")
		error(404, "Not found", { code: "route.not-found" });
};
