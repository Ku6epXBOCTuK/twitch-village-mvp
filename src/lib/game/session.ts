import { Application, DOMAdapter, type Ticker } from "pixi.js";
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
import { campfireEffect } from "./effects/catalog.js";
import {
	createLayout,
	setWidgetMode,
	syncScreen,
	toggleWidgetMode,
	type WidgetMode,
} from "./layout.js";
import { createLevel } from "./level.js";
import { startPerfProbe } from "./perf.js";
import { createProfileSync, type ProfileSync } from "./profile-sync.js";
import { spawnStoredViewers } from "./profiles.js";
import type { RenderApp } from "./render-context.js";
import { createRenderContext, syncLayoutLayers } from "./render-context.js";
import { createGameRenderer, type GameRenderer } from "./renderer.js";
import type { GameSettings } from "./settings.js";
import { createLogicSystems } from "./systems/index.js";
import { createDefaultTerrain } from "./tiles/index.js";
import type { Size } from "./types.js";
import { restoreViewerStates, snapshotViewerStates } from "./viewer-state.js";
import { visibleBounds } from "./viewport.js";

const MAX_FRAME_MS = 50;
const TARGET_FPS = 30;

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
	mode?: WidgetMode;
	transport: StorageTransport<ViewerRecord[]>;
	createApp: (canvas: HTMLCanvasElement) => Promise<SessionApp>;
	loadAssets: () => Promise<GameAssets>;
	connectChat: (commands: ViewerCommands) => Disposable;
	now?: () => number;
	rng?: () => number;
}

export interface GameSession extends Disposable {
	readonly commands: ViewerCommands;
	setMode(mode: WidgetMode): void;
	toggleMode(): void;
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
			powerPreference: "high-performance",
			resolution: 1,
			autoDensity: false,
		});
		app.ticker.maxFPS = TARGET_FPS;
		return app;
	} catch (error) {
		app.destroy(true);
		throw error;
	}
}

function createMeasureText() {
	const canvas = DOMAdapter.get().createCanvas(1, 1);
	const context = canvas.getContext("2d");
	if (!context) throw new Error("[game] 2D canvas context is unavailable");
	return (text: string, fontSize: number): Size => {
		context.font = `${fontSize}px sans-serif`;
		const metrics = context.measureText(text);
		const ascent = metrics.actualBoundingBoxAscent;
		const descent = metrics.actualBoundingBoxDescent;
		return {
			width: metrics.width,
			height: ascent + descent > 0 ? ascent + descent : fontSize,
		};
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
		const layout = createLayout(
			{ width: app.screen.width, height: app.screen.height },
			deps.mode ?? "background",
		);
		const view = visibleBounds(layout.content);
		const level = createLevel(createDefaultTerrain(), {
			x: view.minX,
			y: view.minY,
		});
		const ctx = createGameContext({
			screen: app.screen,
			layout,
			settings: deps.settings,
			profiles: viewerStore,
			level,
			measureText: createMeasureText(),
			now: deps.now,
			rng: deps.rng,
		});
		const renderCtx = createRenderContext(ctx, { app, assets });

		const readWindowSize = (): Size => {
			if (typeof window !== "undefined") {
				return { width: window.innerWidth, height: window.innerHeight };
			}
			return { width: app.screen.width, height: app.screen.height };
		};
		const syncLayout = () => {
			syncScreen(layout, readWindowSize());
			syncLayoutLayers(renderCtx);
		};
		const onWindowResize = () => syncLayout();
		if (typeof window !== "undefined") {
			window.addEventListener("resize", onWindowResize);
		}
		const stopPerfProbe = startPerfProbe(app, ctx.world);
		const gameRenderer = createGameRenderer(renderCtx);
		renderer = gameRenderer;
		const gameCore = createGameCore(ctx, [
			...createLogicSystems(ctx),
			...gameRenderer.systems,
		]);
		core = gameCore;

		const sync = createProfileSync({
			store: viewerStore,
			spawn: (records) => spawnStoredViewers(ctx, records),
			onLoaded: (records) => restoreViewerStates(ctx, records),
			snapshot: () => snapshotViewerStates(ctx),
			signal,
		});
		profileSync = sync;
		sync.start();

		gameRenderer.spawnEffect(campfireEffect, CAMPFIRE_POSITION);
		for (let i = 0; i < ANIMAL_COUNT; i++) gameCore.spawnAnimal();

		const commands: ViewerCommands = {
			joinViewer: (identity, options) => gameCore.joinViewer(identity, options),
			removeBots: () => gameCore.removeBots(),
			chop: (userId) => gameCore.chop(userId),
			plant: (userId) => gameCore.plant(userId),
			mine: (userId) => gameCore.mine(userId),
			react: (userId) => gameCore.react(userId),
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
			setMode(mode) {
				setWidgetMode(layout, mode);
				syncLayoutLayers(renderCtx);
			},
			toggleMode() {
				toggleWidgetMode(layout);
				syncLayoutLayers(renderCtx);
			},
			[Symbol.dispose]() {
				if (disposed) return;
				disposed = true;
				if (typeof window !== "undefined") {
					window.removeEventListener("resize", onWindowResize);
				}
				app.ticker.remove(update);
				stopPerfProbe();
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
