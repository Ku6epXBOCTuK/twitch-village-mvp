import { Container, Graphics, Texture } from "pixi.js";
import {
	PLAYER_ACTIONS,
	PLAYER_FISH_PHASES,
	PLAYER_VIEWS,
	type PlayerAction,
	type PlayerFishPhase,
	type PlayerView,
} from "#lib/assets/sheets.js";
import type { GameRuntime, GameRuntimeOptions } from "../runtime/context.js";
import { ensureCamera } from "../sim/camera.js";
import type { WidgetMode } from "../sim/layout.js";
import type { GameSettingsOverrides } from "../sim/settings.js";
import { makeGameRuntime } from "../sim/testing.js";
import type { Entity, Size } from "../sim/types.js";
import type { GameAssets } from "./assets.js";
import { createRenderRegistry, type RenderContext } from "./render-context.js";

type RenderContextOverrides = Partial<
	Omit<RenderContext["render"], "camera">
> & {
	game?: GameRuntime;
	settings?: GameSettingsOverrides;
	viewport?: GameRuntimeOptions["viewport"];
	screen?: Size;
	mode?: WidgetMode;
};

export function makeRenderContext(
	entities: Entity[] = [],
	{
		game: providedGame,
		settings,
		viewport,
		screen,
		mode,
		...renderOverrides
	}: RenderContextOverrides = {},
): RenderContext {
	const game =
		providedGame ??
		makeGameRuntime(entities, {
			settings,
			...(viewport ? { viewport } : {}),
			...(screen ? { screen } : {}),
			...(mode ? { mode } : {}),
		});
	const camera = ensureCamera(game);
	return {
		game,
		render: {
			app: { stage: new Container(), renderer: { render: () => {} } },
			assets: makeGameAssets(),
			layers: {
				content: new Container(),
				world: new Container(),
				spotlight: new Container(),
				window: new Container(),
				mask: new Graphics(),
			},
			registry: createRenderRegistry(),
			camera,
			effects: {
				play: () => false,
				playAt: () => false,
				stop: () => {},
				stopAll: () => {},
				isPlaying: () => false,
				update: () => {},
				dispose: () => {},
			},
			...renderOverrides,
		},
	};
}

export function makeGameAssets(
	options: { textures?: Texture[]; tiles?: GameAssets["tiles"] } = {},
): GameAssets {
	const textures = options.textures ?? [Texture.EMPTY];
	return {
		player: Object.fromEntries(
			(Object.keys(PLAYER_VIEWS) as PlayerView[]).map((view) => [
				view,
				{
					idle: textures,
					walk: textures,
					actions: Object.fromEntries(
						PLAYER_ACTIONS.map((action) => [action, textures]),
					) as Record<PlayerAction, Texture[]>,
					fish: Object.fromEntries(
						PLAYER_FISH_PHASES.map((phase) => [phase.id, textures]),
					) as Record<PlayerFishPhase, Texture[]>,
				},
			]),
		) as GameAssets["player"],
		animals: {
			chicken: textures,
			cow: textures,
			pig: textures,
			sheep: textures,
		},
		tiles: options.tiles ?? ({} as GameAssets["tiles"]),
		trees: { large: Texture.EMPTY, small: textures },
		props: { bridgeWood: Texture.EMPTY },
	};
}
