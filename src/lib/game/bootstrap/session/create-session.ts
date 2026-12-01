import { Application, DOMAdapter, type Ticker } from "pixi.js";
import type { ViewerCommands } from "#lib/chat/commands.js";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import {
	createViewerStore,
	type StoragePort,
} from "#lib/features/persistence/index.js";
import { campfireEffect } from "../../effects/catalog.js";
import type { GameAssets } from "../../render/assets.js";
import { startPerfProbe as startDefaultPerfProbe } from "../../render/perf.js";
import type { RenderApp } from "../../render/render-context.js";
import { createRenderContext } from "../../render/render-context.js";
import {
	createGameRenderer,
	type GameRenderer,
} from "../../render/renderer.js";
import {
	createGameRuntime,
	createViewportController,
} from "../../runtime/context.js";
import {
	ANIMAL_COUNT,
	CAMPFIRE_POSITION,
	MAP_BORDER_PX,
} from "../../sim/config.js";
import { createGameCore, type GameCore } from "../../sim/core.js";
import type { WidgetMode } from "../../sim/layout.js";
import { createLevel } from "../../sim/level.js";
import { createProfileSync, type ProfileSync } from "../../sim/profile-sync.js";
import type { GameSettings } from "../../sim/settings.js";
import { createLogicSystems } from "../../sim/systems/index.js";
import { createViewerTimeoutSystem } from "../../sim/systems/viewer-timeout.js";
import { createDefaultTerrain } from "../../sim/tiles/index.js";
import type { Entity, Size } from "../../sim/types.js";
import { createViewerCommandService } from "../../sim/viewer-commands.js";
import { createViewerRoster } from "../../sim/viewer-roster.js";
import { createViewerStateController } from "../../sim/viewer-state.js";
import { createSessionScope, type SessionScope } from "./scope.js";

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

export interface SessionPlatform {
	readScreen(): Size;
	onResize(listener: () => void): () => void;
	startPerfProbe(
		app: SessionApp,
		world: import("miniplex").World<Entity>,
	): () => void;
}

export interface GameSessionDeps {
	canvas: HTMLCanvasElement;
	channel: string;
	settings: GameSettings;
	mode?: WidgetMode;
	profileStorage: StoragePort<ViewerRecord[]>;
	createApp: (canvas: HTMLCanvasElement) => Promise<SessionApp>;
	loadAssets: () => Promise<GameAssets>;
	connectChat: (commands: ViewerCommands) => Disposable;
	now?: () => number;
	rng?: () => number;
	platform?: Partial<SessionPlatform>;
}

export interface GameSession extends Disposable {
	readonly commands: ViewerCommands;
	setMode(mode: WidgetMode): void;
	toggleMode(): void;
}

interface BootstrappedSession {
	app: SessionApp;
	assets: GameAssets;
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

function throwIfAborted(signal: AbortSignal | undefined): void {
	if (signal?.aborted) {
		throw new DOMException("Game session aborted", "AbortError");
	}
}

async function bootstrapSession(
	deps: Pick<GameSessionDeps, "loadAssets" | "createApp" | "canvas">,
	signal: AbortSignal | undefined,
): Promise<BootstrappedSession> {
	throwIfAborted(signal);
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
		throwIfAborted(signal);
		return { assets, app: createdApp };
	} catch (error) {
		failed = true;
		destroyApp();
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

function resolvePlatform(
	deps: GameSessionDeps,
	app: SessionApp,
): SessionPlatform {
	return {
		readScreen:
			deps.platform?.readScreen ??
			(() => {
				if (typeof window !== "undefined") {
					return { width: window.innerWidth, height: window.innerHeight };
				}
				return { width: app.screen.width, height: app.screen.height };
			}),
		onResize:
			deps.platform?.onResize ??
			((listener) => {
				if (typeof window === "undefined") return () => {};
				window.addEventListener("resize", listener);
				return () => window.removeEventListener("resize", listener);
			}),
		startPerfProbe: deps.platform?.startPerfProbe ?? startDefaultPerfProbe,
	};
}

function createSessionCommands(
	core: GameCore,
	renderer: GameRenderer,
): ViewerCommands {
	return {
		joinViewer: (identity, options) => core.joinViewer(identity, options),
		removeBots: () => core.removeBots(),
		chop: (userId) => core.chop(userId),
		plant: (userId) => core.plant(userId),
		mine: (userId) => core.mine(userId),
		react: (userId) => core.react(userId),
		focusViewer: (userId) => renderer.focusViewer(userId),
	};
}

function composeSession(
	deps: GameSessionDeps,
	boot: BootstrappedSession,
	signal: AbortSignal | undefined,
	scope: SessionScope,
): Omit<GameSession, typeof Symbol.dispose> {
	const platform = resolvePlatform(deps, boot.app);
	const viewport = createViewportController(
		platform.readScreen(),
		deps.mode ?? "background",
	);
	scope.defer(
		platform.onResize(() => viewport.syncScreen(platform.readScreen())),
	);

	const viewerStore = createViewerStore(deps.profileStorage);
	const level = createLevel(createDefaultTerrain(), {
		x: MAP_BORDER_PX,
		y: MAP_BORDER_PX,
	});
	const ctx = createGameRuntime({
		viewport: viewport.view,
		settings: deps.settings,
		profiles: viewerStore,
		level,
		measureText: createMeasureText(),
		nowMs: deps.now,
		rng: deps.rng,
	});
	const renderCtx = createRenderContext(ctx, boot, viewport);

	scope.defer(platform.startPerfProbe(boot.app, ctx.world));

	const renderer = createGameRenderer(renderCtx);
	scope.defer(() => renderer.dispose());

	const viewerState = createViewerStateController();
	const roster = createViewerRoster(ctx, viewerState);
	const commandService = createViewerCommandService(ctx, viewerState);
	const logicSystems = [
		...createLogicSystems(ctx),
		createViewerTimeoutSystem(roster),
	];
	const core = createGameCore(ctx, logicSystems, roster, commandService);
	scope.defer(() => core.dispose());

	const sync: ProfileSync = createProfileSync({
		store: viewerStore,
		spawn: (records) => roster.restoreStored(records),
		onLoaded: (records) => viewerState.restore(ctx, records),
		snapshot: () => viewerState.snapshot(ctx),
		signal,
	});
	scope.defer(() => sync.dispose());
	sync.start();

	renderer.spawnEffect(campfireEffect, CAMPFIRE_POSITION);
	for (let i = 0; i < ANIMAL_COUNT; i++) core.spawnAnimal();

	const commands = createSessionCommands(core, renderer);
	const chat = deps.connectChat(commands);
	scope.defer(() => chat[Symbol.dispose]());

	const update = (ticker: Ticker) => {
		const dt = Math.min(ticker.deltaMS, MAX_FRAME_MS) / 1000;
		core.step(dt);
		renderer.step(dt);
		sync.tick(dt);
	};
	boot.app.ticker.add(update);
	scope.defer(() => boot.app.ticker.remove(update));

	return {
		commands,
		setMode(mode) {
			viewport.setMode(mode);
		},
		toggleMode() {
			viewport.toggleMode();
		},
	};
}

export async function createGameSession(
	deps: GameSessionDeps,
	signal?: AbortSignal,
): Promise<GameSession> {
	const boot = await bootstrapSession(deps, signal);
	const scope = createSessionScope();
	scope.defer(() => boot.app.destroy(true));

	try {
		throwIfAborted(signal);
		const session = composeSession(deps, boot, signal, scope);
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
