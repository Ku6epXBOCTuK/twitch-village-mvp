import { getServerContext } from "#lib/server/runtime.js";

export const load = () => ({
	channel: getServerContext().config.channel,
});
