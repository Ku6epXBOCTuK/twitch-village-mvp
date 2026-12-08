import * as campfire from "pixelfx/fx/fire/campfire";
import * as starIris from "pixelfx/fx/transitions/star-iris";
import type { FxId } from "../../runtime/visual-command.js";
import type { FxModule } from "./types.js";

export const fxModules = {
	"fire/campfire": campfire,
	"transitions/star-iris": starIris,
} as const satisfies Record<FxId, FxModule>;

export type { FxId } from "../../runtime/visual-command.js";
