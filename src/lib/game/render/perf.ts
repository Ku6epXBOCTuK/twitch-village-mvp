import type { World } from "miniplex";
import { logger } from "#lib/logger.js";
import type { Entity, Size } from "../sim/types.js";

interface PerfHost {
	screen: Size;
	ticker: {
		add(listener: () => void): void;
		remove(listener: () => void): void;
	};
	renderer: unknown;
}

export function startPerfProbe(
	app: PerfHost,
	world: World<Entity>,
): () => void {
	if (!import.meta.env.DEV) return () => {};

	let rendererName = "unknown";
	const renderer = app.renderer as unknown as {
		type: unknown;
		gl?: WebGLRenderingContext | WebGL2RenderingContext;
	};
	const gl = renderer.gl;
	if (gl) {
		const ext = gl.getExtension("WEBGL_debug_renderer_info");
		if (ext)
			rendererName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
	}

	const periodMs = 1000;
	let acc = 0;
	let frames = 0;
	let last = performance.now();

	const tick = () => {
		const now = performance.now();
		acc += now - last;
		last = now;
		frames++;
		if (acc < periodMs) return;

		const memory = (performance as { memory?: { usedJSHeapSize: number } })
			.memory;
		logger.warn("[perf]", {
			fps: Math.round((frames * 1000) / acc),
			entities: world.entities.length,
			viewers: world.with("viewer").entities.length,
			canvas: [app.screen.width, app.screen.height],
			dpr: window.devicePixelRatio,
			renderer: String(renderer.type),
			gpu: rendererName,
			heapMB: memory ? Math.round(memory.usedJSHeapSize / 1_048_576) : null,
		});
		frames = 0;
		acc = 0;
	};

	app.ticker.add(tick);
	return () => app.ticker.remove(tick);
}
