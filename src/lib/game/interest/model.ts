import type { Director, EffectTarget, Interest, Position } from "../types.js";

export type InterestCurve = "linear" | "quadratic" | "logarithmic";

export interface CameraDirectorSettings {
	curve: InterestCurve;
	tau: number;
	noveltyFloor: number;
	minInterest: number;
	minAttention: number;
	clusterRadius: number;
	slot: number;
	history: number;
	holdNovelty: number;
	preemptFactor: number;
	minSwitchInterval: number;
	idleDelay: number;
	chatGain: number;
	chatTau: number;
}

export const DEFAULT_CAMERA_DIRECTOR: CameraDirectorSettings = {
	curve: "linear",
	tau: 8,
	noveltyFloor: 0.5,
	minInterest: 0.03,
	minAttention: 0.02,
	clusterRadius: 140,
	slot: 4,
	history: 2,
	holdNovelty: 0.6,
	preemptFactor: 1.6,
	minSwitchInterval: 1.2,
	idleDelay: 6,
	chatGain: 0.3,
	chatTau: 10,
};

export const MAX_CHAT_REACTIONS = 12;

export interface InterestView {
	entity: EffectTarget;
	interest: Interest;
	position: Position;
}

export interface ClusterView {
	key: string;
	group: string;
	center: Position;
	representative: EffectTarget;
	interest: number;
	novelty: number;
	crowd: number;
	attention: number;
	participants: number;
}

interface RawCluster {
	group: string;
	members: InterestView[];
	center: Position;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function curveValue(curve: InterestCurve, value: number): number {
	const x = clamp01(value);
	switch (curve) {
		case "quadratic":
			return x * x;
		case "logarithmic":
			return Math.log1p(4 * x) / Math.log1p(4);
		case "linear":
			return x;
	}
}

export function noveltyOf(
	since: number,
	now: number,
	cfg: CameraDirectorSettings,
): number {
	return (
		cfg.noveltyFloor +
		(1 - cfg.noveltyFloor) * Math.exp(-Math.max(0, now - since) / cfg.tau)
	);
}

export function chatBonusOf(
	reactions: number,
	cfg: CameraDirectorSettings,
): number {
	return cfg.chatGain * Math.log1p(Math.max(0, reactions));
}

export function clusterInterests(
	views: readonly InterestView[],
	now: number,
	cfg: CameraDirectorSettings,
): ClusterView[] {
	const raw: RawCluster[] = [];

	for (const view of views) {
		const scored = curveValue(
			cfg.curve,
			view.interest.base + chatBonusOf(view.interest.reactions, cfg),
		);
		if (scored < cfg.minInterest) continue;

		let cluster = raw.find(
			(candidate) =>
				candidate.group === view.interest.group &&
				Math.hypot(
					candidate.center.x - view.position.x,
					candidate.center.y - view.position.y,
				) <= cfg.clusterRadius,
		);
		if (!cluster) {
			cluster = {
				group: view.interest.group,
				members: [],
				center: { ...view.position },
			};
			raw.push(cluster);
		}

		cluster.members.push(view);
		const count = cluster.members.length;
		cluster.center = {
			x: cluster.center.x + (view.position.x - cluster.center.x) / count,
			y: cluster.center.y + (view.position.y - cluster.center.y) / count,
		};
	}

	const result: ClusterView[] = [];
	for (const cluster of raw) {
		let baseSum = 0;
		let interest = -Infinity;
		let novelty = 0;
		let representative = cluster.members[0]!;

		for (const member of cluster.members) {
			baseSum += member.interest.base;
			const scored = curveValue(
				cfg.curve,
				member.interest.base + chatBonusOf(member.interest.reactions, cfg),
			);
			if (scored > interest) {
				interest = scored;
				representative = member;
			}
			novelty = Math.max(novelty, noveltyOf(member.interest.since, now, cfg));
		}

		const crowd = 1 + Math.log1p(baseSum);
		const attention = interest * crowd * novelty;
		if (attention < cfg.minAttention) continue;

		result.push({
			key: `${cluster.group}:${Math.round(cluster.center.x / cfg.clusterRadius)}:${Math.round(cluster.center.y / cfg.clusterRadius)}`,
			group: cluster.group,
			center: cluster.center,
			representative: representative.entity,
			interest,
			novelty,
			crowd,
			attention,
			participants: cluster.members.length,
		});
	}
	return result;
}

export function pickWeighted<T extends { attention: number }>(
	items: readonly T[],
	sample: number,
): T {
	let total = 0;
	for (const item of items) total += item.attention;
	let threshold = (total > 0 ? clamp01(sample) : 0) * total;
	for (const item of items) {
		threshold -= item.attention;
		if (threshold <= 0) return item;
	}
	return items[items.length - 1]!;
}

function select(
	state: Director,
	cluster: ClusterView,
	now: number,
	cfg: CameraDirectorSettings,
): Director {
	return {
		...state,
		focusKey: cluster.key,
		focusEntity: cluster.representative,
		switchedAt: now,
		slotAt: now,
		history: [cluster.key, ...state.history].slice(0, cfg.history),
		generation: state.generation + 1,
	};
}

export function decide(
	state: Director,
	clusters: readonly ClusterView[],
	now: number,
	sample: number,
	cfg: CameraDirectorSettings,
): Director {
	let next = state;
	const current = clusters.find((cluster) => cluster.key === state.focusKey);
	if (current && current.representative !== state.focusEntity) {
		next = {
			...next,
			focusEntity: current.representative,
			generation: next.generation + 1,
		};
	}

	const challenger = clusters
		.filter((cluster) => cluster.key !== next.focusKey)
		.reduce<ClusterView | undefined>(
			(best, cluster) =>
				!best || cluster.attention > best.attention ? cluster : best,
			undefined,
		);
	const required = current
		? current.attention * cfg.preemptFactor
		: Number.NEGATIVE_INFINITY;
	const canSwitch = !current || now - next.switchedAt >= cfg.minSwitchInterval;
	if (challenger && canSwitch && challenger.attention >= required) {
		return select(next, challenger, now, cfg);
	}

	if (current && current.novelty > cfg.holdNovelty) return next;
	if (now - next.slotAt < cfg.slot) return next;

	const eligible = clusters.filter(
		(cluster) =>
			cluster.key !== next.focusKey && !next.history.includes(cluster.key),
	);
	if (eligible.length) {
		return select(next, pickWeighted(eligible, sample), now, cfg);
	}

	if (
		clusters.length === 0 &&
		next.focusKey &&
		now - next.switchedAt >= cfg.idleDelay
	) {
		return {
			...next,
			focusKey: undefined,
			focusEntity: undefined,
			history: [],
			switchedAt: now,
			slotAt: now,
			generation: next.generation + 1,
		};
	}
	return { ...next, slotAt: now };
}
