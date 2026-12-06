import { BitmapFontManager, Cache, TextStyle } from "pixi.js";
import { describe, expect, it } from "vitest";
import { makeRenderContext } from "../testing.js";
import { VIEWER_LABEL_FONT, viewerLabelStyle } from "./fonts.js";
import { createSpotlightSystem } from "./systems/spotlight.js";
import { createViewerRenderSystem } from "./systems/viewer-render.js";

describe("viewer label font", () => {
	it("keeps one installed font across render system lifecycles", () => {
		const getFont = () =>
			BitmapFontManager.getFont("a", new TextStyle(viewerLabelStyle()));
		const spotlight = createSpotlightSystem(makeRenderContext());
		const font = getFont();

		expect(Cache.has(`${VIEWER_LABEL_FONT}-bitmap`)).toBe(true);

		const viewer = createViewerRenderSystem(makeRenderContext());
		const secondViewer = createViewerRenderSystem(makeRenderContext());
		spotlight.dispose?.();
		viewer.dispose?.();
		secondViewer.dispose?.();

		expect(Cache.has(`${VIEWER_LABEL_FONT}-bitmap`)).toBe(true);
		expect(getFont() === font).toBe(true);
	});
});
