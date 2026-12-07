import type { Ticker } from "pixi.js";
import type { ViewerCommands } from "#lib/domain/chat-command.js";
import { createViewerStore } from "#lib/features/persistence/index.js";
import { PLACE_EFFECTS } from "../../effects/catalog.js";
import { createRenderContext } from "../../render/render-context.js";
import {
	createGameRenderer,
	type GameRenderer,
} from "../../render/renderer.js";
import { createViewportController } from "../../runtime/context.js";
import { ANIMAL_COUNT, MAP_BORDER_PX } from "../../sim/config.js";
import { createGameRuntime } from "../../sim/context.js";
import { createGameCore, type GameCore } from "../../sim/core.js";
import { createLevel, type GameLevel } from "../../sim/level.js";
import { createProfileSync, type ProfileSync } from "../../sim/profile-sync.js";
import { createLogicSystems } from "../../sim/systems/index.js";
import { createViewerTimeoutSystem } from "../../sim/systems/viewer-timeout.js";
import { createDefaultTerrain } from "../../sim/tiles/index.js";
import { createViewerCommandService } from "../../sim/viewer-commands.js";
import { createViewerRoster } from "../../sim/viewer-roster.js";
import { createViewerStateController } from "../../sim/viewer-state.js";
import type {
	BootstrappedSession,
	GameSession,
	GameSessionDeps,
} from "./contracts.js";
import { createMeasureText, resolvePlatform } from "./platform.js";
import type { SessionScope } from "./scope.js";

const MAX_FRAME_MS = 50;

function createSessionCommands(
	core: GameCore,
	renderer: GameRenderer,
): ViewerCommands {
	return {
		joinViewer: (identity, options) => core.joinViewer(identity, options),
		removeBots: () => core.removeBots(),
		assignJob: (userId, kind) => core.assignJob(userId, kind),
		react: (userId) => core.react(userId),
		focusViewer: (userId) => renderer.focusViewer(userId),
	};
}

function seedInitialWorld(
	core: GameCore,
	renderer: GameRenderer,
	level: GameLevel,
): void {
	for (const place of level.places) {
		const effect = PLACE_EFFECTS[place.kind];
		if (effect) renderer.spawnEffect(effect, place.position);
	}
	for (let i = 0; i < ANIMAL_COUNT; i++) core.spawnAnimal();
}

function attachSessionLoop(
	app: BootstrappedSession["app"],
	core: GameCore,
	renderer: GameRenderer,
	sync: ProfileSync,
	scope: SessionScope,
): void {
	const update = (ticker: Ticker) => {
		const dt = Math.min(ticker.deltaMS, MAX_FRAME_MS) / 1000;
		core.step(dt);
		renderer.step(dt);
		sync.tick(dt);
	};
	app.ticker.add(update);
	scope.defer(() => app.ticker.remove(update));
}

export function composeSession(
	deps: GameSessionDeps,
	boot: BootstrappedSession,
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
	});
	scope.defer(() => sync.dispose());
	sync.start();

	seedInitialWorld(core, renderer, level);

	const commands = createSessionCommands(core, renderer);
	const chat = deps.connectChat(commands);
	scope.defer(() => chat[Symbol.dispose]());

	attachSessionLoop(boot.app, core, renderer, sync, scope);

	return {
		setMode(mode) {
			viewport.setMode(mode);
		},
		toggleMode() {
			viewport.toggleMode();
		},
	};
}
