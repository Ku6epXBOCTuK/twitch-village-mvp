const SPEC = "\\.(spec|test)\\.ts$";
const GAME_ENTRY =
	"^src/lib/game/(index|testing)\\.ts$|^src/lib/game/sim/tiles/index\\.ts$";

module.exports = {
	forbidden: [
		{
			name: "no-circular-game",
			severity: "error",
			from: { path: "^src/lib/game" },
			to: { circular: true },
		},
		{
			name: "no-game-root-shims",
			severity: "error",
			comment:
				"Game modules must be imported from canonical layer paths or curated barrels (index.ts, testing.ts, systems/index.ts).",
			from: { path: "^src" },
			to: {
				path: "^src/lib/game/(?!index\\.ts$|testing\\.ts$|sim/|render/|runtime/|effects/|bootstrap/|systems/)",
			},
		},
		{
			name: "game-public-api-only",
			severity: "error",
			comment:
				"Only game code may depend on game internals; consumers use curated barrels.",
			from: { path: "^src/", pathNot: "^src/lib/game/" },
			to: { path: "^src/lib/game/", pathNot: GAME_ENTRY },
		},
		{
			name: "sim-no-pixi",
			severity: "error",
			from: { path: "^src/lib/game/sim", pathNot: SPEC },
			to: { path: "^node_modules/pixi\\.js" },
		},
		{
			name: "sim-no-render-effects-bootstrap",
			severity: "error",
			from: { path: "^src/lib/game/sim", pathNot: SPEC },
			to: { path: "^src/lib/game/(render|effects|bootstrap)" },
		},
		{
			name: "sim-no-chat-server-persistence",
			severity: "error",
			from: { path: "^src/lib/game/sim", pathNot: SPEC },
			to: { path: "^src/lib/(chat|server|features/persistence)" },
		},
		{
			name: "runtime-no-upper-layers",
			severity: "error",
			from: { path: "^src/lib/game/runtime", pathNot: SPEC },
			to: { path: "^src/lib/game/(sim|render|effects|bootstrap)" },
		},
		{
			name: "runtime-no-pixi-chat-server-persistence",
			severity: "error",
			from: { path: "^src/lib/game/runtime", pathNot: SPEC },
			to: {
				path: [
					"^node_modules/pixi\\.js",
					"^src/lib/(chat|server|features/persistence)",
				],
			},
		},
		{
			name: "render-no-chat-server-persistence",
			severity: "error",
			from: { path: "^src/lib/game/render", pathNot: SPEC },
			to: { path: "^src/lib/(chat|server|features/persistence)" },
		},
		{
			name: "render-no-bootstrap",
			severity: "error",
			from: { path: "^src/lib/game/render", pathNot: SPEC },
			to: { path: "^src/lib/game/bootstrap" },
		},
		{
			name: "effects-no-chat-server-persistence",
			severity: "error",
			from: { path: "^src/lib/game/effects", pathNot: SPEC },
			to: { path: "^src/lib/(chat|server|features/persistence)" },
		},
		{
			name: "effects-no-bootstrap",
			severity: "error",
			from: { path: "^src/lib/game/effects", pathNot: SPEC },
			to: { path: "^src/lib/game/bootstrap" },
		},
		{
			name: "effects-no-render-context",
			severity: "error",
			comment:
				"Effects must depend on narrow ports/contracts, not the full render context.",
			from: { path: "^src/lib/game/effects", pathNot: SPEC },
			to: { path: "^src/lib/game/render/render-context\\.ts$" },
		},
		{
			name: "server-shared-domain-only",
			severity: "error",
			from: { path: "^src/lib/server" },
			to: { path: "^src/lib/(features|game|chat|components)" },
		},
		{
			name: "server-runtime-only-composition-root",
			severity: "error",
			comment:
				"Server process runtime is owned by hooks.server.ts; request and route code must use App.Locals.",
			from: {
				path: "^src/",
				pathNot: [
					"^src/hooks\\.server\\.ts$",
					"^src/lib/server/runtime\\.spec\\.ts$",
				],
			},
			to: { path: "^src/lib/server/runtime\\.ts$" },
		},
		{
			name: "remote-thin-adapter",
			severity: "error",
			from: { path: "\\.remote\\.ts$" },
			to: { path: "^src/lib/(game|components)" },
		},
		{
			name: "http-boundary-only",
			severity: "error",
			comment:
				"HTTP error translation lives at the boundary; core layers return typed failures.",
			from: {
				path: [
					"^src/lib/domain/",
					"^src/lib/features/persistence/",
					"^src/lib/game/(sim|runtime|render|effects)/",
					"^src/lib/chat/",
				],
			},
			to: {
				path: [
					"^src/lib/server/failure-http\\.ts$",
					"^src/lib/server/require-writer\\.ts$",
				],
			},
		},
		{
			name: "chat-no-game",
			severity: "error",
			from: { path: "^src/lib/chat" },
			to: { path: "^src/lib/game" },
		},
		{
			name: "assets-manifest-pure",
			severity: "error",
			from: { path: "^src/lib/assets/manifest\\.ts$" },
			to: { path: "^(?!src/lib/assets/manifest\\.ts$).*" },
		},
		{
			name: "spec-no-game-core-session-barrel",
			severity: "error",
			comment:
				"Booting the whole game session/core belongs in tests/integration; test systems directly.",
			from: {
				path: "\\.(spec|test)\\.ts$",
				pathNot: "^tests/",
			},
			to: {
				path: [
					"^src/lib/game/sim/core\\.ts$",
					"^src/lib/game/bootstrap/session/(index|create-session)\\.ts$",
					"^src/lib/game/index\\.ts$",
				],
			},
		},
	],
	options: {
		doNotFollow: {
			path: "node_modules",
		},
		tsPreCompilationDeps: true,
		tsConfig: {
			fileName: "tsconfig.json",
		},
		reporterOptions: {
			text: {
				highlightFocused: true,
			},
		},
	},
};
