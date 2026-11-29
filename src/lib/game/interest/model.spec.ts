import { describe, expect, it } from "vitest";
import { makeEntity } from "../testing.js";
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
	pickWeighted,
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
	if (!found) throw new Error(`missing cluster ${group}`);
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
		const clusters = clusterInterests(bossAndHare(), 50, cfg);
		expect(clusters).toHaveLength(2);

		const boss = clusterOf(clusters, "combat:boss");
		const hare = clusterOf(clusters, "combat:trivial");
		expect(boss.participants).toBe(9);
		expect(boss.crowd).toBeCloseTo(1 + Math.log1p(8.1), 3);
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

	it("picks clusters with probability proportional to attention", () => {
		const low = { attention: 1 };
		const high = { attention: 3 };
		expect(pickWeighted([high, low], 0.5)).toBe(high);
		expect(pickWeighted([high, low], 0.9)).toBe(low);
	});

	it("lets a fresh action interrupt the current focus", () => {
		const clusters = clusterInterests(
			[view("work:chop", 0.35, 0, 0), view("work:mine", 0.5, 500, 50)],
			50,
			cfg,
		);
		const current = clusterOf(clusters, "work:chop");
		const fresh = clusterOf(clusters, "work:mine");
		const next = decide(state(current, 0), clusters, 50, 0.5, cfg);

		expect(next.focusKey).toBe(fresh.key);
		expect(next.generation).toBe(2);
		expect(next.history).toEqual([fresh.key]);
	});

	it("holds a fresh focus through the rotation slot", () => {
		const clusters = clusterInterests(
			[view("work:chop", 0.35, 0, 50), view("work:chop", 0.35, 500, 50)],
			50,
			cfg,
		);
		const current = clusters[0]!;
		const held = state(current, 50);
		const next = decide({ ...held, slotAt: 0 }, clusters, 50, 0.5, cfg);

		expect(next).toEqual({ ...held, slotAt: 0 });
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
		const next = decide(
			{ ...state(current, 0), history: [skipped.key] },
			clusters,
			50,
			0.5,
			cfg,
		);

		expect(next.focusKey).toBe(expected.key);
	});

	it("returns home after the idle delay", () => {
		const clusters = clusterInterests(
			[view("work:chop", 0.35, 0, 50)],
			50,
			cfg,
		);
		const next = decide(state(clusters[0]!, 0), [], 50, 0.5, cfg);

		expect(next.focusKey).toBeUndefined();
		expect(next.focusEntity).toBeUndefined();
		expect(next.generation).toBe(2);
	});
});
