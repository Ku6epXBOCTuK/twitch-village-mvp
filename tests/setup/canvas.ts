import {
	DOMAdapter,
	type ICanvas,
	type ICanvasRenderingContext2D,
} from "pixi.js";

export interface PublishedFrame {
	data: Uint8ClampedArray;
}

export const publishedFrames: PublishedFrame[] = [];

export function lastPublishedPixels(): Uint8Array | undefined {
	const last = publishedFrames.at(-1);
	return last && new Uint8Array(last.data.buffer);
}

if (typeof globalThis.CanvasRenderingContext2D === "undefined") {
	(
		globalThis as { CanvasRenderingContext2D?: unknown }
	).CanvasRenderingContext2D = class CanvasRenderingContext2D {};
}

const originalAdapter = DOMAdapter.get();

const createCanvas = (width = 0, height = 0): ICanvas => {
	const context = {
		createImageData: (w: number, h: number) => ({
			width: w,
			height: h,
			data: new Uint8ClampedArray(w * h * 4),
		}),
		putImageData: (image: PublishedFrame) => {
			publishedFrames.push(image);
		},
		measureText: (text: string) => ({
			width: text.length * 10,
			actualBoundingBoxAscent: 10,
			actualBoundingBoxDescent: 2,
		}),
		fillText: () => {},
		clearRect: () => {},
		fillRect: () => {},
		save: () => {},
		restore: () => {},
		setTransform: () => {},
		scale: () => {},
		translate: () => {},
	} as unknown as ICanvasRenderingContext2D;
	return {
		width,
		height,
		getContext: (id: string) => (id === "2d" ? context : null),
	} as unknown as ICanvas;
};

DOMAdapter.set({ ...originalAdapter, createCanvas });
