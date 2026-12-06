import type { Size } from "#lib/domain/geometry.js";
import {
	DEFAULT_DESIGN,
	deriveLayout,
	type LayoutView,
	type WidgetMode,
} from "./layout.js";
import type { Viewport } from "./ports.js";

export interface ViewportController {
	readonly view: Viewport;
	syncScreen(screen: Size): void;
	setMode(mode: WidgetMode): void;
	toggleMode(): void;
	subscribe(listener: (view: Viewport) => void): () => void;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface MutableViewport {
	screen: Mutable<Size>;
	layout: MutableLayout;
}

interface MutableLayout {
	mode: WidgetMode;
	content: Mutable<LayoutView["content"]>;
	design: Mutable<Size>;
	scale: number;
	offset: Mutable<LayoutView["offset"]>;
	windowCenter: Mutable<LayoutView["windowCenter"]>;
	contentCenter: Mutable<LayoutView["contentCenter"]>;
}

function sameScreen(a: Readonly<Size>, b: Readonly<Size>): boolean {
	return a.width === b.width && a.height === b.height;
}

function writeLayout(target: MutableLayout, source: LayoutView): void {
	target.mode = source.mode;
	target.content.x = source.content.x;
	target.content.y = source.content.y;
	target.content.width = source.content.width;
	target.content.height = source.content.height;
	target.design.width = source.design.width;
	target.design.height = source.design.height;
	target.scale = source.scale;
	target.offset.x = source.offset.x;
	target.offset.y = source.offset.y;
	target.windowCenter.x = source.windowCenter.x;
	target.windowCenter.y = source.windowCenter.y;
	target.contentCenter.x = source.contentCenter.x;
	target.contentCenter.y = source.contentCenter.y;
}

export function createViewportController(
	screen: Size,
	mode: WidgetMode = "active",
	design: Readonly<Size> = DEFAULT_DESIGN,
): ViewportController {
	const currentScreen: Mutable<Size> = {
		width: screen.width,
		height: screen.height,
	};
	const layout = deriveLayout(currentScreen, mode, design);
	const currentLayout: MutableLayout = {
		mode: layout.mode,
		content: { ...layout.content },
		design: { ...layout.design },
		scale: layout.scale,
		offset: { ...layout.offset },
		windowCenter: { ...layout.windowCenter },
		contentCenter: { ...layout.contentCenter },
	};
	const currentView: MutableViewport = {
		screen: currentScreen,
		layout: currentLayout,
	};
	const view = currentView as unknown as Viewport;
	const listeners = new Set<(view: Viewport) => void>();

	const emit = () => {
		for (const listener of listeners) listener(view);
	};

	return {
		get view() {
			return view;
		},
		syncScreen(nextScreen) {
			if (sameScreen(currentScreen, nextScreen)) return;
			currentScreen.width = nextScreen.width;
			currentScreen.height = nextScreen.height;
			writeLayout(
				currentLayout,
				deriveLayout(currentScreen, currentLayout.mode, currentLayout.design),
			);
			emit();
		},
		setMode(nextMode) {
			if (currentLayout.mode === nextMode) return;
			writeLayout(
				currentLayout,
				deriveLayout(currentScreen, nextMode, currentLayout.design),
			);
			emit();
		},
		toggleMode() {
			const nextMode =
				currentLayout.mode === "background" ? "active" : "background";
			writeLayout(
				currentLayout,
				deriveLayout(currentScreen, nextMode, currentLayout.design),
			);
			emit();
		},
		subscribe(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
}
