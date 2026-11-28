import type { GameContext } from "../context.js";
import type { RenderContext } from "../render-context.js";

export type System = ((dt: number) => void) & { dispose?: () => void };
export type SystemFactory<C extends GameContext = GameContext> = (
	ctx: C,
) => System;
export type SystemGroup<C extends GameContext = GameContext> = {
	name: string;
	factories: SystemFactory<C>[];
};
export type RenderSystemFactory = SystemFactory<RenderContext>;
export type RenderSystemGroup = SystemGroup<RenderContext>;
