import { okAsync } from "neverthrow";
import { Container } from "pixi.js";
import { describe, expect, test, vi } from "vitest";
import type { ChatPort } from "#lib/domain/chat-command.js";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { StorageError } from "#lib/features/persistence/port.js";
import {
	createGameSession,
	type GameSessionDeps,
	type SessionApp,
} from "#lib/game/bootstrap/session/index.js";
import type { GameAssets } from "#lib/game/render/assets.js";
import { defaultSettings } from "#lib/game/sim/settings.js";
import { makeGameAssets } from "#lib/game/testing.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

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
		settings: defaultSettings(),
		profileStorage: {
			load: () => okAsync<ViewerRecord[], StorageError>([]),
			save: () => okAsync<ViewerRecord[], StorageError>([]),
		},
		createApp: async () => fakeApp().app,
		loadAssets: async () => makeGameAssets(),
		connectChat: () => ({ [Symbol.dispose]() {} }),
		...overrides,
	};
}

describe("game session", () => {
	test("aborting during asset loading leaves no app or chat", async () => {
		let release: (assets: GameAssets) => void = () => {};
		const destroy = vi.fn();
		const createApp = vi.fn(async () => ({
			stage: new Container(),
			renderer: { render() {} },
			screen: { width: 800, height: 600 },
			ticker: { add() {}, remove() {} },
			destroy,
		}));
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
		expect(connectChat).not.toHaveBeenCalled();
		if (createApp.mock.calls.length > 0) {
			expect(destroy).toHaveBeenCalledTimes(1);
		}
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

	test("a disposed session saves pending profiles after bootstrap abort", async () => {
		const { app } = fakeApp();
		const save = vi.fn(() => okAsync<ViewerRecord[], StorageError>([]));
		const controller = new AbortController();
		let chat: ChatPort | undefined;
		const session = await createGameSession(
			makeDeps({
				createApp: async () => app,
				profileStorage: {
					load: () => okAsync<ViewerRecord[], StorageError>([]),
					save,
				},
				connectChat: (connected) => {
					chat = connected;
					return { [Symbol.dispose]() {} };
				},
			}),
			controller.signal,
		);

		chat?.observe({
			userId: "u1",
			user: "alice",
			login: "alice",
			channel: "chan",
			text: "привет",
			isMod: false,
		});
		controller.abort();
		session[Symbol.dispose]();
		await flush();

		expect(save).toHaveBeenCalledTimes(1);
		expect(save).toHaveBeenCalledWith(
			expect.arrayContaining([
				expect.objectContaining({ userId: "u1", user: "alice" }),
			]),
			expect.any(String),
		);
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

	test("mid-init failure disposes registered platform resources and app", async () => {
		const { app, destroy } = fakeApp();
		const removeResize = vi.fn();
		const stopPerfProbe = vi.fn();

		await expect(
			createGameSession(
				makeDeps({
					createApp: async () => app,
					platform: {
						readScreen: () => ({ width: 800, height: 600 }),
						onResize: () => removeResize,
						startPerfProbe: () => stopPerfProbe,
					},
					connectChat: () => {
						throw new Error("chat failed");
					},
				}),
			),
		).rejects.toThrow("chat failed");

		expect(removeResize).toHaveBeenCalledTimes(1);
		expect(stopPerfProbe).toHaveBeenCalledTimes(1);
		expect(destroy).toHaveBeenCalledTimes(1);
	});

	test("asset load failure destroys app created by parallel bootstrap", async () => {
		let rejectAssets: (error: unknown) => void = () => {};
		let resolveApp: (app: SessionApp) => void = () => {};
		const { app, destroy } = fakeApp();
		const pending = createGameSession(
			makeDeps({
				loadAssets: () =>
					new Promise<GameAssets>((_, reject) => {
						rejectAssets = reject;
					}),
				createApp: () =>
					new Promise<SessionApp>((resolve) => {
						resolveApp = resolve;
					}),
			}),
		);

		rejectAssets(new Error("assets failed"));
		resolveApp(app);

		await expect(pending).rejects.toThrow("assets failed");
		await Promise.resolve();
		await Promise.resolve();
		expect(destroy).toHaveBeenCalledTimes(1);
	});
});
