import type { GameRuntime } from "../context.js";
import type { RenderContext } from "../render-context.js";

export type System = ((dt: number) => void) & { dispose?: () => void };
export type SystemFactory<TDeps> = (deps: TDeps) => System;
export type SystemGroup<TDeps> = {
	name: string;
	factories: SystemFactory<TDeps>[];
};
export type LogicSystemFactory = SystemFactory<GameRuntime>;
export type LogicSystemGroup = SystemGroup<GameRuntime>;
export type RenderSystemFactory = SystemFactory<RenderContext>;
export type RenderSystemGroup = SystemGroup<RenderContext>;
