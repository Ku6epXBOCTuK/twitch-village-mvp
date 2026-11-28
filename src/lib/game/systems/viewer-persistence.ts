import { logger } from "#lib/logger.js";
import { captureProfile } from "../profiles.js";
import type { SystemFactory } from "./types.js";

export const createViewerPersistenceSystem: SystemFactory = (ctx) => {
	const viewers = ctx.world.with("viewer");

	return () => {
		if (!ctx.viewersDirty) return;
		ctx.viewersDirty = false;

		void ctx.viewerStore
			.load()
			.andThen(() => {
				for (const entity of viewers) {
					captureProfile(ctx, entity);
				}
				return ctx.viewerStore.save([...ctx.viewerProfiles.values()]);
			})
			.orTee((error) => {
				logger.error("[persistence] viewer sync failed", error.cause);
			});
	};
};
