import type { World } from "miniplex";
import { easeInOut } from "../runtime/easing.js";
import { FOCUS_ZOOM, MAP_HEIGHT_PX, MAP_WIDTH_PX } from "./config.js";
import type { ViewportPort, WorldPort } from "./context.js";
import type { CameraCommand } from "./timelines.js";
import type {
	CameraEntity,
	CameraState,
	EffectTarget,
	Entity,
	Position,
	Size,
} from "./types.js";
import { mapScale } from "./viewport.js";

function home(): Position {
	return { x: MAP_WIDTH_PX / 2, y: MAP_HEIGHT_PX / 2 };
}

export function createCameraState(screen: Size): CameraState {
	return { center: home(), zoom: mapScale(screen) };
}

export function findCamera(world: World<Entity>): CameraEntity | undefined {
	for (const entity of world.with("camera")) return entity;
	return undefined;
}

export function ensureCamera(ctx: WorldPort & ViewportPort): CameraEntity {
	const existing = findCamera(ctx.world);
	if (existing) return existing;

	return ctx.world.add({ camera: createCameraState(ctx.viewport.screen) });
}

export function cameraStop(state: CameraState): void {
	state.pan = undefined;
	state.zoomTween = undefined;
	state.follow = undefined;
}

export function cameraPanTo(
	state: CameraState,
	target: EffectTarget,
	duration: number,
): void {
	state.follow = target;
	state.pan = { from: state.center, target, elapsed: 0, duration };
}

export function cameraPanHome(state: CameraState, duration: number): void {
	state.follow = undefined;
	state.pan = { from: state.center, target: "home", elapsed: 0, duration };
}

export function cameraZoomTo(
	state: CameraState,
	factor: number,
	duration: number,
): void {
	state.zoomTween = { from: state.zoom, to: factor, elapsed: 0, duration };
}

export function cameraReset(state: CameraState, screen: Size): void {
	cameraStop(state);
	state.center = home();
	state.zoom = mapScale(screen);
}

export function applyCameraCommands(
	state: CameraState,
	commands: readonly CameraCommand[],
	target: EffectTarget,
	duration: number,
	screen: Size,
): void {
	for (const command of commands) {
		if (command.op === "pan") {
			if (command.to === "target") cameraPanTo(state, target, duration);
			else cameraPanHome(state, duration);
		} else {
			cameraZoomTo(
				state,
				command.to === "focus" ? FOCUS_ZOOM : mapScale(screen),
				duration,
			);
		}
	}
}

export function cameraToScreen(
	state: CameraState,
	screen: Size,
	position: Position,
): Position {
	return {
		x: screen.width / 2 + (position.x - state.center.x) * state.zoom,
		y: screen.height / 2 + (position.y - state.center.y) * state.zoom,
	};
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

export function clampCamera(state: CameraState, viewport: Size): void {
	const halfW = viewport.width / 2 / state.zoom;
	const halfH = viewport.height / 2 / state.zoom;
	const minX = Math.min(halfW, MAP_WIDTH_PX / 2);
	const maxX = MAP_WIDTH_PX - minX;
	const minY = Math.min(halfH, MAP_HEIGHT_PX / 2);
	const maxY = MAP_HEIGHT_PX - minY;
	state.center = {
		x: clamp(state.center.x, minX, maxX),
		y: clamp(state.center.y, minY, maxY),
	};
}

export function cameraStep(
	state: CameraState,
	dt: number,
	viewport: Size,
): void {
	const pan = state.pan;
	if (pan) {
		pan.elapsed = Math.min(pan.elapsed + dt, pan.duration);
		const t = pan.duration > 0 ? easeInOut(pan.elapsed / pan.duration) : 1;
		const to = pan.target === "home" ? home() : pan.target.position;
		state.center = {
			x: pan.from.x + (to.x - pan.from.x) * t,
			y: pan.from.y + (to.y - pan.from.y) * t,
		};
		if (pan.elapsed >= pan.duration) state.pan = undefined;
	} else if (state.follow) {
		state.center = { ...state.follow.position };
	}

	const zoom = state.zoomTween;
	if (zoom) {
		zoom.elapsed = Math.min(zoom.elapsed + dt, zoom.duration);
		const t = zoom.duration > 0 ? easeInOut(zoom.elapsed / zoom.duration) : 1;
		state.zoom = zoom.from + (zoom.to - zoom.from) * t;
		if (zoom.elapsed >= zoom.duration) state.zoomTween = undefined;
	}

	clampCamera(state, viewport);
}
