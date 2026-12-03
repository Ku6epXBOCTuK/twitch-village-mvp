import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => ({
	channel: locals.channel,
});
