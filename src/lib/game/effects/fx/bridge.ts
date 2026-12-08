import { clearFrame, composite, createFrame, createFx } from "pixelfx";
import {
	AnimatedSprite,
	CanvasSource,
	DOMAdapter,
	Rectangle,
	Sprite,
	Texture,
} from "pixi.js";
import { invariant } from "#lib/invariant.js";
import type { Position } from "../../sim/types.js";
import type { FxModule, FxParams } from "./types.js";

export interface FxSprite {
	sprite: Sprite;
	pixels: Uint8Array;
	update(dt: number, position: Position): void;
	destroy(): void;
}

export function createFxSprite(module: FxModule, params: FxParams): FxSprite {
	return createLiveFxSprite(module, params);
}

export function createBakedFxSprite(
	module: FxModule,
	params: FxParams,
): FxSprite {
	const [w, h] = module.meta.size ?? [64, 64];
	const [ox, oy] = module.meta.origin ?? [w / 2, h];
	const duration = module.meta.duration ?? 1;
	const fps = module.meta.fps ?? 30;
	const count = Math.max(1, Math.round(duration * fps));
	const columns = Math.ceil(Math.sqrt(count));
	const rows = Math.ceil(count / columns);

	const canvas = DOMAdapter.get().createCanvas(columns * w, rows * h);
	const context = canvas.getContext("2d");
	invariant(context, "[pixelfx] 2D canvas context is unavailable");
	context.imageSmoothingEnabled = false;
	const imageData = context.createImageData(w, h);
	const pixels = new Uint8Array(w * h * 4);
	const frame = createFrame(w, h);

	const { options, ...rest } = params;
	const fx = createFx(module, { ...rest, ...options, x: ox, y: oy });

	for (let i = 0; i < count; i++) {
		clearFrame(frame);
		fx.draw(frame);
		composite(frame, pixels);
		imageData.data.set(pixels);
		context.putImageData(
			imageData,
			(i % columns) * w,
			Math.floor(i / columns) * h,
		);
		fx.update(1 / fps);
	}

	const source = new CanvasSource({
		resource: canvas,
		width: columns * w,
		height: rows * h,
		alphaMode: "no-premultiply-alpha",
		scaleMode: "nearest",
	});
	const atlas = new Texture({ source });
	const frames: Texture[] = [];
	for (let i = 0; i < count; i++) {
		const col = i % columns;
		const row = Math.floor(i / columns);
		frames.push(
			new Texture({
				source: atlas.source,
				frame: new Rectangle(col * w, row * h, w, h),
			}),
		);
	}

	const sprite = new AnimatedSprite(frames, false);
	sprite.anchor.set(ox / w, oy / h);
	sprite.roundPixels = true;
	let phase = 0;

	return {
		sprite,
		pixels: new Uint8Array(0),

		update(dt, position) {
			phase = (phase + dt * fps) % count;
			sprite.currentFrame = Math.floor(phase) % count;
			sprite.x = position.x;
			sprite.y = position.y;
		},

		destroy() {
			sprite.destroy();
			for (const frameTexture of frames) frameTexture.destroy(false);
			atlas.destroy(true);
		},
	};
}

function createLiveFxSprite(module: FxModule, params: FxParams): FxSprite {
	const [w, h] = module.meta.size ?? [64, 64];
	const [ox, oy] = module.meta.origin ?? [w / 2, h];
	const frame = createFrame(w, h);
	const pixels = new Uint8Array(w * h * 4);
	const canvas = DOMAdapter.get().createCanvas(w, h);
	const context = canvas.getContext("2d");
	invariant(context, "[pixelfx] 2D canvas context is unavailable");
	const imageData = context.createImageData(w, h);
	const source = new CanvasSource({
		resource: canvas,
		width: w,
		height: h,
		alphaMode: "no-premultiply-alpha",
		scaleMode: "nearest",
	});
	const texture = new Texture({ source });
	const sprite = new Sprite(texture);
	sprite.anchor.set(ox / w, oy / h);
	sprite.roundPixels = true;

	const { options, ...rest } = params;
	const fx = createFx(module, { ...rest, ...options, x: ox, y: oy });

	return {
		sprite,
		pixels,

		update(dt, position) {
			fx.update(dt);
			clearFrame(frame);
			fx.draw(frame);
			composite(frame, pixels);
			imageData.data.set(pixels);
			context.putImageData(imageData, 0, 0);
			source.update();
			sprite.x = position.x;
			sprite.y = position.y;
		},

		destroy() {
			sprite.destroy();
			texture.destroy(true);
		},
	};
}
