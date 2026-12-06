import type {
	BootstrappedSession,
	GameSessionDeps,
	SessionApp,
} from "./contracts.js";

export function throwIfAborted(bootstrapSignal: AbortSignal | undefined): void {
	if (bootstrapSignal?.aborted) {
		throw new DOMException("Game session aborted", "AbortError");
	}
}

export async function bootstrapSession(
	deps: Pick<GameSessionDeps, "loadAssets" | "createApp" | "canvas">,
	bootstrapSignal: AbortSignal | undefined,
): Promise<BootstrappedSession> {
	throwIfAborted(bootstrapSignal);
	let app: SessionApp | undefined;
	let failed = false;
	let appDestroyed = false;
	const destroyApp = () => {
		if (appDestroyed || !app) return;
		appDestroyed = true;
		app.destroy(true);
	};

	try {
		const [assets, createdApp] = await Promise.all([
			deps.loadAssets(),
			deps.createApp(deps.canvas).then((created) => {
				app = created;
				if (failed) destroyApp();
				return created;
			}),
		]);
		throwIfAborted(bootstrapSignal);
		return { assets, app: createdApp };
	} catch (error) {
		failed = true;
		destroyApp();
		throw error;
	}
}
