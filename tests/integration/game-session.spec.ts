import { okAsync } from "neverthrow";
import { Container } from "pixi.js";
import { describe, expect, test, vi } from "vitest";
import type { GameAssets } from "#lib/game/assets.js";
import {
	createGameSession,
	type GameSessionDeps,
	type SessionApp,
} from "#lib/game/session.js";
import { defaultSettings } from "#lib/game/settings.js";
import { makeGameAssets } from "#lib/game/testing.js";

function fakeApp() {
	const destroy = vi.fn();
	const app: SessionApp = {
		stage: new Container(),
		renderer: { render() {} },
		screen: { width: 800, height: 600 },
		ticker: { add() {}, remove() {} },
		destroy,
	};
	return { app, destroy };
}

function makeDeps(overrides: Partial<GameSessionDeps> = {}): GameSessionDeps {
	return {
		canvas: {} as HTMLCanvasElement,
		channel: "channel",
		settings: defaultSettings(),
		transport: () => ({
			load: () => okAsync([]),
			save: () => okAsync(undefined),
		}),
		createApp: async () => fakeApp().app,
		loadAssets: async () => makeGameAssets(),
		connectChat: () => ({ [Symbol.dispose]() {} }),
		...overrides,
	};
}

describe("game session", () => {
	test("aborting during asset loading leaves no app or chat", async () => {
		let release: (assets: GameAssets) => void = () => {};
		const createApp = vi.fn(async () => fakeApp().app);
		const connectChat = vi.fn(() => ({ [Symbol.dispose]() {} }));
		const controller = new AbortController();
		const pending = createGameSession(
			makeDeps({
				loadAssets: () =>
					new Promise<GameAssets>((resolve) => {
						release = resolve;
					}),
				createApp,
				connectChat,
			}),
			controller.signal,
		);

		controller.abort();
		release(makeGameAssets());

		await expect(pending).rejects.toThrow(DOMException);
		expect(createApp).not.toHaveBeenCalled();
		expect(connectChat).not.toHaveBeenCalled();
	});

	test("aborting during app creation destroys the app", async () => {
		let release: (app: SessionApp) => void = () => {};
		let started: () => void = () => {};
		const called = new Promise<void>((resolve) => {
			started = resolve;
		});
		const { app, destroy } = fakeApp();
		const controller = new AbortController();
		const pending = createGameSession(
			makeDeps({
				createApp: () => {
					started();
					return new Promise<SessionApp>((resolve) => {
						release = resolve;
					});
				},
			}),
			controller.signal,
		);

		await called;
		controller.abort();
		release(app);

		await expect(pending).rejects.toThrow(DOMException);
		expect(destroy).toHaveBeenCalledTimes(1);
	});

	test("disposes chat, renderer and app exactly once", async () => {
		const { app, destroy } = fakeApp();
		const chatDispose = vi.fn();
		const session = await createGameSession(
			makeDeps({
				createApp: async () => app,
				connectChat: () => ({ [Symbol.dispose]: chatDispose }),
			}),
		);

		session[Symbol.dispose]();
		session[Symbol.dispose]();

		expect(chatDispose).toHaveBeenCalledTimes(1);
		expect(destroy).toHaveBeenCalledTimes(1);
	});
});
