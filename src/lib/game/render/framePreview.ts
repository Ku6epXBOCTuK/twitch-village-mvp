import type { Texture } from "pixi.js";
import { invariant } from "#lib/invariant.js";

export function frameToDataUrl(texture: Texture, scale = 1): string {
	const frame = texture.frame;
	const canvas = document.createElement("canvas");
	canvas.width = frame.width * scale;
	canvas.height = frame.height * scale;
	const ctx = canvas.getContext("2d");
	invariant(ctx, "2D canvas context unavailable");
	ctx.imageSmoothingEnabled = false;
	ctx.drawImage(
		texture.source.resource as CanvasImageSource,
		frame.x,
		frame.y,
		frame.width,
		frame.height,
		0,
		0,
		canvas.width,
		canvas.height,
	);
	return canvas.toDataURL();
}
