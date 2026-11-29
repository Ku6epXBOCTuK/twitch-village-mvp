import { Application, Text, TextStyle, type Ticker } from "pixi.js";
import type { ViewerCommands } from "#lib/chat/commands.js";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import {
	createViewerStore,
	type StorageTransport,
} from "#lib/features/persistence/index.js";
import type { GameAssets } from "./assets.js";
import { ANIMAL_COUNT, CAMPFIRE_POSITION } from "./config.js";
import { createGameContext } from "./context.js";
import { createGameCore, type GameCore } from "./core.js";
import { CAMPFIRE_EFFECT_ID } from "./effects/catalog.js";
import { createLevel } from "./level.js";
import { createProfileSync, type ProfileSync } from "./profile-sync.js";
import type { RenderApp } from "./render-context.js";
import { createRenderContext } from "./render-context.js";
import { createGameRenderer, type GameRenderer } from "./renderer.js";
import type { GameSettings } from "./settings.js";
import { createLogicSystems } from "./systems/index.js";
import { createDefaultTerrain } from "./tiles/index.js";
import type { Size } from "./types.js";
import { visibleBounds } from "./viewport.js";

const MAX_FRAME_MS = 50;

export interface SessionApp extends RenderApp {
	screen: Size;
	ticker: {
		add(listener: (ticker: Ticker) => void): void;
		remove(listener: (ticker: Ticker) => void): void;
	};
	destroy(rendererDestroyOptions?: boolean): void;
}

export interface GameSessionDeps {
	canvas: HTMLCanvasElement;
	channel: string;
	settings: GameSettings;
	transport: StorageTransport<ViewerRecord[]>;
	createApp: (canvas: HTMLCanvasElement) => Promise<SessionApp>;
	loadAssets: () => Promise<GameAssets>;
	connectChat: (commands: ViewerCommands) => Disposable;
	now?: () => number;
	rng?: () => number;
}

export interface GameSession extends Disposable {
	readonly commands: ViewerCommands;
}

export async function createPixiApp(
	canvas: HTMLCanvasElement,
): Promise<SessionApp> {
	const app = new Application();
	try {
		await app.init({
			canvas,
			backgroundAlpha: 0,
			resizeTo: window,
			antialias: false,
		});
		return app;
	} catch (error) {
		app.destroy(true);
		throw error;
	}
}

function createMeasureText() {
	const styles = new Map<number, TextStyle>();
	return (text: string, fontSize: number): Size => {
		let style = styles.get(fontSize);
		if (!style) {
			style = new TextStyle({ fontSize });
			styles.set(fontSize, style);
		}
		const probe = new Text({ text, style });
		const size = { width: probe.width, height: probe.height };
		probe.destroy();
		return size;
	};
}

function throwIfAborted(signal: AbortSignal | undefined): void {
	if (signal?.aborted) {
		throw new DOMException("Game session aborted", "AbortError");
	}
}

export async function createGameSession(
	deps: GameSessionDeps,
	signal?: AbortSignal,
): Promise<GameSession> {
	throwIfAborted(signal);

	const assets = await deps.loadAssets();
	throwIfAborted(signal);

	const app = await deps.createApp(deps.canvas);
	let chat: Disposable | undefined;
	let renderer: GameRenderer | undefined;
	let core: GameCore | undefined;
	let profileSync: ProfileSync | undefined;

	try {
		throwIfAborted(signal);

		const viewerStore = createViewerStore(deps.channel, deps.transport);
		const view = visibleBounds(app.screen);
		const level = createLevel(createDefaultTerrain(), {
			x: view.minX,
			y: view.minY,
		});
		const ctx = createGameContext({
			screen: app.screen,
			settings: deps.settings,
			viewerStore,
			level,
			measureText: createMeasureText(),
			now: deps.now,
			rng: deps.rng,
		});
		const renderCtx = createRenderContext(ctx, { app, assets });
		const gameRenderer = createGameRenderer(renderCtx);
		renderer = gameRenderer;
		const gameCore = createGameCore(ctx, [
			...createLogicSystems(ctx),
			...gameRenderer.systems,
		]);
		core = gameCore;

		const sync = createProfileSync({
			store: viewerStore,
			restore: (records) => gameCore.restoreProfiles(records),
			snapshot: () => gameCore.snapshotProfiles(),
			isDirty: () => ctx.viewersDirty,
			markSynced: () => {
				ctx.viewersDirty = false;
			},
			signal,
		});
		profileSync = sync;
		sync.start();

		gameRenderer.spawnEffect({ id: CAMPFIRE_EFFECT_ID }, CAMPFIRE_POSITION);
		for (let i = 0; i < ANIMAL_COUNT; i++) gameCore.spawnAnimal();

		const commands: ViewerCommands = {
			joinViewer: (identity, options) => gameCore.joinViewer(identity, options),
			removeBots: () => gameCore.removeBots(),
			chop: (userId) => gameCore.chop(userId),
			plant: (userId) => gameCore.plant(userId),
			mine: (userId) => gameCore.mine(userId),
			focusViewer: (userId) => gameRenderer.focusViewer(userId),
		} satisfies ViewerCommands;
		const activeChat = deps.connectChat(commands);
		chat = activeChat;

		const update = (ticker: Ticker) => {
			const dt = Math.min(ticker.deltaMS, MAX_FRAME_MS) / 1000;
			gameCore.step(dt);
			sync.tick(dt);
		};
		app.ticker.add(update);

		let disposed = false;
		return {
			commands,
			[Symbol.dispose]() {
				if (disposed) return;
				disposed = true;
				app.ticker.remove(update);
				sync.dispose();
				activeChat[Symbol.dispose]();
				gameCore.dispose();
				gameRenderer.dispose();
				app.destroy(true);
			},
		} satisfies GameSession;
	} catch (error) {
		profileSync?.dispose();
		chat?.[Symbol.dispose]();
		core?.dispose();
		renderer?.dispose();
		app.destroy(true);
		throw error;
	}
}
