import type { GameRuntime } from "../../runtime/context.js";

export type System = ((dt: number) => void) & { dispose?: () => void };
export type SystemFactory<TDeps> = (deps: TDeps) => System;
export type SystemGroup<TDeps> = {
	name: string;
	factories: SystemFactory<TDeps>[];
};
export type LogicSystemFactory = SystemFactory<GameRuntime>;
export type LogicSystemGroup = SystemGroup<GameRuntime>;
