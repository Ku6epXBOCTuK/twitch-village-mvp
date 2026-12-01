import { Application, DOMAdapter } from "pixi.js";
import { startPerfProbe as startDefaultPerfProbe } from "../../render/perf.js";
import type { Size } from "../../sim/types.js";
import type {
	GameSessionDeps,
	SessionApp,
	SessionPlatform,
} from "./contracts.js";

const TARGET_FPS = 30;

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

export function createMeasureText() {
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

export function resolvePlatform(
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
