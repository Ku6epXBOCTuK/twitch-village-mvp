import type { PlaceKind } from "#lib/domain/catalog.js";
import type { FxId } from "../runtime/visual-command.js";

export const CAMPFIRE_FX: FxId = "fire/campfire";

export const PLACE_FX: Partial<Record<PlaceKind, FxId>> = {
	campfire: CAMPFIRE_FX,
};
