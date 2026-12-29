import { Container, Graphics, Texture } from "pixi.js";
import { PLAYER_VIEWS, type PlayerView } from "#lib/assets/sheets.js";
import { VISUAL_IDS } from "#lib/assets/visuals.js";
import type { PlaceKind } from "#lib/domain/catalog.js";
import type { Season } from "#lib/domain/season.js";
import type { TileId } from "#lib/domain/tiles.js";
import { PLAYER_ACTION_IDS, type PlayerAction } from "#lib/domain/work.js";
import { ensureCamera } from "../sim/camera.js";
import type { GameRuntime, GameRuntimeOptions } from "../sim/context.js";
import type { WidgetMode } from "../sim/layout.js";
import type { GameSettingsOverrides } from "../sim/settings.js";
import { makeGameRuntime } from "../sim/testing.js";
import { ALL_TILES } from "../sim/tiles/index.js";
import type { Entity, Size } from "../sim/types.js";
import type { GameAssets, GameVisual, WinterDecorAssets } from "./assets.js";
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
				playAt: () => {},
				stop: () => {},
				update: () => {},
				dispose: () => {},
			},
			...renderOverrides,
		},
	};
}

export function makeGameAssets(
	options: {
		textures?: Texture[];
		tiles?: Partial<Record<Season, Partial<Record<TileId, Texture>>>>;
		visuals?: Partial<
			Record<Season, Partial<Record<PlaceKind, readonly GameVisual[]>>>
		>;
		winterDecor?: Partial<WinterDecorAssets>;
	} = {},
): GameAssets {
	const textures = options.textures ?? [Texture.EMPTY];
	const clip = () => [...textures];
	const visualClip = (): readonly GameVisual[] =>
		textures.map((texture): GameVisual => ({ texture, scale: 1 }));
	const baseVisuals = (): GameAssets["visuals"]["summer"] =>
		Object.fromEntries(
			VISUAL_IDS.map((id) => [
				id,
				textures.map((texture): GameVisual => ({ texture, scale: 1 })),
			]),
		) as unknown as GameAssets["visuals"]["summer"];
	const makeTiles = (season: Season): GameAssets["tiles"][Season] =>
		Object.fromEntries(
			ALL_TILES.map((def) => [
				def.id,
				options.tiles?.[season]?.[def.id] ?? Texture.EMPTY,
			]),
		) as GameAssets["tiles"][Season];
	return {
		player: Object.fromEntries(
			(Object.keys(PLAYER_VIEWS) as PlayerView[]).map((view) => [
				view,
				{
					idle: clip(),
					walk: clip(),
					actions: Object.fromEntries(
						PLAYER_ACTION_IDS.map((action) => [action, clip()]),
					) as Record<PlayerAction, Texture[]>,
				},
			]),
		) as GameAssets["player"],
		animals: {
			chicken: textures,
			cow: textures,
			pig: textures,
			sheep: textures,
		},
		tiles: {
			summer: makeTiles("summer"),
			winter: makeTiles("winter"),
		},
		visuals: {
			summer: { ...baseVisuals(), ...options.visuals?.summer },
			winter: { ...baseVisuals(), ...options.visuals?.winter },
		},
		winterDecor: {
			tree: options.winterDecor?.tree ?? visualClip(),
			scatter: options.winterDecor?.scatter ?? visualClip(),
			landmarks: options.winterDecor?.landmarks ?? visualClip(),
		},
	};
}
