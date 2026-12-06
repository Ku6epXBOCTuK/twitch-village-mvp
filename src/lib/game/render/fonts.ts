import { BitmapFont, type TextStyleOptions } from "pixi.js";
import { VIEWER_LABEL_FONT_SIZE } from "../sim/config.js";

export const VIEWER_LABEL_FONT = "viewer-label";

let installed = false;

export function ensureViewerLabelFont(): void {
	if (installed) return;
	BitmapFont.install({
		name: VIEWER_LABEL_FONT,
		style: {
			fontFamily: "sans-serif",
			fontSize: VIEWER_LABEL_FONT_SIZE,
			fill: "#ffffff",
		},
		chars: [["\u0020", "\u007e"], ["\u0400", "\u04ff"], " "],
	});
	installed = true;
}

export function viewerLabelStyle(): TextStyleOptions {
	return {
		fontFamily: VIEWER_LABEL_FONT,
		fontSize: VIEWER_LABEL_FONT_SIZE,
		fill: "#ffffff",
	};
}
