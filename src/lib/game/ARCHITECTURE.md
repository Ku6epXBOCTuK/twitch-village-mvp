# Game architecture

`src/lib/game` is split into physical layers. The dependency graph is enforced
by `dependency-cruiser` (`pnpm run lint:arch`, included in
`pnpm run post-check`).

## Layers

| Layer        | Responsibility                                                                                                             | May depend on                                                                       | Must not depend on                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `runtime/`   | Shared infrastructure ports and helpers (viewport controller, layout, clock/rng/text ports, easing).                       | `#lib/domain/*`, std/lib packages                                                   | `sim/`, `render/`, `effects/`, `bootstrap/`, `pixi.js`, chat/server/persistence         |
| `sim/`       | Simulation/domain: world state, ECS logic, rules, data, logic systems, concrete game runtime and its ports.                | `runtime/`, `#lib/domain/*`, std/lib packages                                       | `render/`, `effects/`, `bootstrap/`, `#lib/assets/`, `pixi.js`, chat/server/persistence |
| `render/`    | Pixi rendering: renderer, render context, assets, render systems, visual perf/testing helpers.                             | `runtime/`, `sim/`, `effects/` contracts/runner, `pixi.js`                          | `bootstrap/`, chat/server/persistence                                                   |
| `effects/`   | Visual effect definitions, runner, actions, fx bridge.                                                                     | `runtime/`, `sim/`, `pixi.js`, pixelfx, narrow render contracts (`render/registry`) | `bootstrap/`, chat/server/persistence, full `render/render-context`                     |
| `bootstrap/` | Composition root/session wiring. The only game layer allowed to wire chat, persistence, Pixi app, sim and render together. | All game layers, chat/persistence ports, `pixi.js`                                  | `#lib/server/*` by default                                                              |

## Rules

- Add new game code to a layer by responsibility, not to `src/lib/game/` root.
  Root keeps only stable barrels/docs.
- Simulation code reads/writes game state through ports and ECS data; it does
  not import Pixi or render modules.
- Render code may read simulation state/types, but it must not import chat,
  server, or persistence.
- Effects expose narrow ports. Do not pass `RenderContext` into effects; pass
  `EffectRunnerDeps`/contracts.
- Cross-layer contracts belong in narrow files (`runtime/ports`,
  `effects/types`, `render/registry`) instead of importing whole owners.
- `runtime/ports` holds infrastructure contracts only. The concrete
  `GameRuntime` and its data ports live in `sim/context`, so runtime never
  imports simulation data types. Shared geometry primitives (`Position`, `Size`)
  are owned by `#lib/domain/geometry`.
- Timed sequences are data in `sim/timelines` and run by one system in `sim/`.
  Camera commands and visual commands share a segment duration, so changing a
  segment moves both. Render projects the active timeline; effects only draw
  ambient sprites and never write ECS state or drive the camera.

## Public API

Production code outside `src/lib/game` imports only the entry points listed in
`GAME_ENTRY` in `.dependency-cruiser.cjs`. `lint:arch` checks this for `src/`
and `tests/`. Spec files are white-box and may import game internals. A new
entry point requires changing `GAME_ENTRY` together with the barrel.

## Checks

```sh
pnpm run lint:arch
pnpm run post-check
```
