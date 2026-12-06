import { bootstrapSession, throwIfAborted } from "./bootstrap.js";
import { composeSession } from "./compose.js";
import type { GameSession, GameSessionDeps } from "./contracts.js";
import { createSessionScope } from "./scope.js";

export async function createGameSession(
	deps: GameSessionDeps,
	bootstrapSignal?: AbortSignal,
): Promise<GameSession> {
	const boot = await bootstrapSession(deps, bootstrapSignal);
	const scope = createSessionScope();
	scope.defer(() => boot.app.destroy(true));

	try {
		throwIfAborted(bootstrapSignal);
		const session = composeSession(deps, boot, scope);
		const dispose = scope.move();
		let disposed = false;
		return {
			...session,
			[Symbol.dispose]() {
				if (disposed) return;
				disposed = true;
				dispose();
			},
		};
	} catch (error) {
		scope.dispose();
		throw error;
	}
}
