import { describe, expect, it } from "vitest";
import { makeEntity } from "../../testing.js";
import type { Director, Interest } from "../types.js";
import {
	type ClusterView,
	chatBonusOf,
	clusterInterests,
	curveValue,
	DEFAULT_CAMERA_DIRECTOR,
	decide,
	type InterestView,
	noveltyOf,
} from "./model.js";

const cfg = { ...DEFAULT_CAMERA_DIRECTOR };

function view(
	group: string,
	base: number,
	x: number,
	since = 0,
	reactions = 0,
): InterestView {
	const interest: Interest = { group, base, since, reactions };
	const entity = makeEntity({ position: { x, y: 0 }, interest });
	return { entity, interest, position: entity.position };
}

function state(cluster: ClusterView, at: number): Director {
	return {
		focusKey: cluster.key,
		focusEntity: cluster.representative,
		switchedAt: at,
		slotAt: at,
		history: [],
		generation: 1,
	};
}

function bossAndHare() {
	const boss = Array.from({ length: 9 }, (_, index) =>
		view("combat:boss", 0.9, index * 20, 50),
	);
	return [...boss, view("combat:trivial", 0.08, 400, 50)];
}

function clusterOf(
	clusters: readonly ClusterView[],
	group: string,
): ClusterView {
	const found = clusters.find((cluster) => cluster.group === group);
	if (!found)
		throw new Error(`no cluster for ${group}; add an interest sample`);
	return found;
}

describe("interest model", () => {
	it("orders the interest curves", () => {
		expect(curveValue("quadratic", 0.5)).toBeLessThan(
			curveValue("linear", 0.5),
		);
		expect(curveValue("linear", 0.5)).toBeLessThan(
			curveValue("logarithmic", 0.5),
		);
		expect(curveValue("quadratic", 5)).toBe(1);
	});

	it("decays novelty towards its floor", () => {
		expect(noveltyOf(0, 0, cfg)).toBe(1);
		expect(noveltyOf(0, 1000, cfg)).toBeCloseTo(cfg.noveltyFloor, 3);
	});

	it("grows the chat bonus slower than linearly", () => {
		expect(chatBonusOf(9, cfg)).toBeLessThan(4 * chatBonusOf(1, cfg));
	});

	it("gives a crowd one clustered share, not one share per participant", () => {
		const views = bossAndHare();
		const clusters = clusterInterests(views, 50, cfg);
		expect(clusters).toHaveLength(2);

		const boss = clusterOf(clusters, "combat:boss");
		const hare = clusterOf(clusters, "combat:trivial");
		const baseSum = views
			.filter((view) => view.interest.group === boss.group)
			.reduce((sum, view) => sum + view.interest.base, 0);
		expect(boss.participants).toBe(
			views.filter((view) => view.interest.group === boss.group).length,
		);
		expect(boss.crowd).toBeCloseTo(1 + Math.log1p(baseSum), 3);
		expect(boss.attention / hare.attention).toBeGreaterThan(20);
	});

	it("removes values below the interest threshold", () => {
		expect(clusterInterests([view("work:chop", 0.01, 0, 50)], 50, cfg)).toEqual(
			[],
		);
	});

	it("lets the quadratic curve cut off a weak action completely", () => {
		const strict = { ...cfg, curve: "quadratic" as const };
		const clusters = clusterInterests(bossAndHare(), 50, strict);
		expect(clusters.map((cluster) => cluster.group)).toEqual(["combat:boss"]);
	});

	it("does not merge a place separated by a gap", () => {
		const clusters = clusterInterests(
			[
				view("work:chop", 0.35, 0, 0),
				view("work:chop", 0.35, 20, 0),
				view("work:chop", 0.35, 120, 0),
			],
			0,
			cfg,
		);
		expect(clusters).toHaveLength(2);
		expect(clusters.map((cluster) => cluster.participants)).toEqual([2, 1]);
	});

	it("keeps the cluster anchored to the earliest interest", () => {
		const first = view("work:chop", 0.35, 0, 0);
		const second = view("work:chop", 0.35, 20, 1);
		const before = clusterInterests([first, second], 10, cfg);
		expect(before).toHaveLength(1);
		expect(before[0]!.representative).toBe(first.entity);

		second.interest.reactions = 12;
		const after = clusterInterests([first, second], 10, cfg);
		expect(after[0]!.key).toBe(before[0]!.key);
		expect(after[0]!.representative).toBe(first.entity);
	});

	it("lets a fresh action interrupt the current focus", () => {
		const clusters = clusterInterests(
			[view("work:chop", 0.35, 0, 0), view("work:mine", 0.5, 500, 50)],
			50,
			cfg,
		);
		const current = clusterOf(clusters, "work:chop");
		const fresh = clusterOf(clusters, "work:mine");
		const held = state(current, 0);
		const next = decide(held, clusters, 50, cfg);

		expect(next.focusKey).toBe(fresh.key);
		expect(next.generation).toBeGreaterThan(held.generation);
		expect(next.history).toEqual([fresh.key]);
	});

	it("holds until the slot ends and then rotates", () => {
		const clusters = clusterInterests(
			[view("work:chop", 0.35, 0, 50), view("work:chop", 0.35, 500, 50)],
			50,
			cfg,
		);
		const current = clusters[0]!;
		const now = 50;
		const held = { ...state(current, now), slotAt: now - cfg.slot + 1 };
		expect(decide(held, clusters, now, cfg)).toEqual(held);

		const due = { ...state(current, now), slotAt: now - cfg.slot };
		expect(decide(due, clusters, now, cfg).focusKey).toBe(clusters[1]!.key);
	});

	it("excludes recent clusters from the rotation", () => {
		const clusters = clusterInterests(
			[
				view("work:chop", 0.35, 0, 0),
				view("work:chop", 0.35, 500, 0),
				view("work:chop", 0.35, 1000, 0),
			],
			50,
			cfg,
		);
		const current = clusters[0]!;
		const skipped = clusters[1]!;
		const expected = clusters[2]!;
		const now = 50;
		const next = decide(
			{
				...state(current, now),
				slotAt: now - cfg.slot,
				history: [skipped.key],
			},
			clusters,
			now,
			cfg,
		);

		expect(next.focusKey).toBe(expected.key);
	});

	it("spends one slot at each place over a long run", () => {
		const clusters = clusterInterests(
			[
				view("work:chop", 0.35, 0, 0),
				view("work:chop", 0.35, 500, 0),
				view("work:chop", 0.35, 1000, 0),
			],
			0,
			cfg,
		);
		let director = state(clusters[0]!, 0);
		const visits = new Map<string, number>();
		const horizon = cfg.slot * clusters.length * 2;
		for (let now = 1; now <= horizon; now++) {
			const next = decide(director, clusters, now, cfg);
			if (next !== director && next.focusKey) {
				visits.set(next.focusKey, (visits.get(next.focusKey) ?? 0) + 1);
			}
			director = next;
		}

		expect(visits.size).toBe(clusters.length);
		const counts = [...visits.values()];
		expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
	});

	it("returns home after the idle delay", () => {
		const clusters = clusterInterests(
			[view("work:chop", 0.35, 0, 50)],
			50,
			cfg,
		);
		const held = state(clusters[0]!, 0);
		const next = decide(held, [], cfg.idleDelay + 1, cfg);

		expect(next.focusKey).toBeUndefined();
		expect(next.focusEntity).toBeUndefined();
		expect(next.generation).toBeGreaterThan(held.generation);
	});
});
