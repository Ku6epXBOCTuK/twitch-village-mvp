import type { Ticker } from "pixi.js";
import type { ViewerCommands } from "#lib/chat/commands.js";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { StoragePort } from "#lib/features/persistence/index.js";
import type { GameAssets } from "../../render/assets.js";
import type { RenderApp } from "../../render/render-context.js";
import type { WidgetMode } from "../../sim/layout.js";
import type { GameSettings } from "../../sim/settings.js";
import type { Entity, Size } from "../../sim/types.js";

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

export interface BootstrappedSession {
	app: SessionApp;
	assets: GameAssets;
}
