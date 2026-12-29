import type { GameStateTransport } from "./port.js";
import { GameStateStore } from "./game-state-store.js";

export type {
	Failure,
	ProfileSyncStore,
	GameStateTransport,
} from "./port.js";
export { GameStateStore } from "./game-state-store.js";

export function createGameStateStore(
	storage: GameStateTransport,
): GameStateStore {
	return new GameStateStore(storage);
}
