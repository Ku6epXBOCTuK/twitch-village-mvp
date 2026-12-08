import { error } from "@sveltejs/kit";
import { BOUNDARY_BY_ID } from "#lib/game/sim/tiles/index.js";
import type { PageLoad } from "./$types.js";

export const load: PageLoad = ({ params }) => {
	const boundary = BOUNDARY_BY_ID.get(params.boundary);
	if (!boundary) error(404, "Unknown boundary", { code: "route.not-found" });
	return { boundaryId: boundary.id };
};
