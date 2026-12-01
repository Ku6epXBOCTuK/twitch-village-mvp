import * as campfire from "pixelfx/fx/fire/campfire";
import * as starIris from "pixelfx/fx/transitions/star-iris";
import type { FxModule } from "./types.js";

export const fxModules = {
	"fire/campfire": campfire,
	"transitions/star-iris": starIris,
} as const satisfies Record<string, FxModule>;

export type FxId = keyof typeof fxModules;
