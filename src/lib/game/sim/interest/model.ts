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
	slot: 20,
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
}

const entityIds = new WeakMap<object, number>();
let nextEntityId = 1;

function idOf(entity: object): number {
	const existing = entityIds.get(entity);
	if (existing !== undefined) return existing;
	const id = nextEntityId++;
	entityIds.set(entity, id);
	return id;
}

function centerOf(members: readonly InterestView[]): Position {
	let x = 0;
	let y = 0;
	for (const member of members) {
		x += member.position.x;
		y += member.position.y;
	}
	return { x: x / members.length, y: y / members.length };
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
	const ordered = [...views].sort(
		(a, b) =>
			a.interest.since - b.interest.since || idOf(a.entity) - idOf(b.entity),
	);
	const raw: RawCluster[] = [];
	const byGroup = new Map<string, RawCluster[]>();
	const radius = cfg.clusterRadius / 2;
	const radiusSq = radius * radius;

	for (const view of ordered) {
		const scored = curveValue(
			cfg.curve,
			view.interest.base + chatBonusOf(view.interest.reactions, cfg),
		);
		if (scored < cfg.minInterest) continue;

		const group = view.interest.group;
		const candidates = byGroup.get(group) ?? [];
		let cluster = candidates.find((candidate) =>
			candidate.members.some((member) => {
				const dx = member.position.x - view.position.x;
				const dy = member.position.y - view.position.y;
				return dx * dx + dy * dy <= radiusSq;
			}),
		);
		if (!cluster) {
			cluster = { group, members: [] };
			raw.push(cluster);
			candidates.push(cluster);
			byGroup.set(group, candidates);
		}
		cluster.members.push(view);
	}

	const result: ClusterView[] = [];
	for (const cluster of raw) {
		let baseSum = 0;
		let interest = -Infinity;
		let novelty = 0;

		for (const member of cluster.members) {
			baseSum += member.interest.base;
			const scored = curveValue(
				cfg.curve,
				member.interest.base + chatBonusOf(member.interest.reactions, cfg),
			);
			if (scored > interest) interest = scored;
			novelty = Math.max(novelty, noveltyOf(member.interest.since, now, cfg));
		}

		const crowd = 1 + Math.log1p(baseSum);
		const attention = interest * crowd * novelty;
		if (attention < cfg.minAttention) continue;

		const anchor = cluster.members[0]!;
		result.push({
			key: `${cluster.group}:${idOf(anchor.entity)}`,
			group: cluster.group,
			center: centerOf(cluster.members),
			representative: anchor.entity,
			interest,
			novelty,
			crowd,
			attention,
			participants: cluster.members.length,
		});
	}
	return result;
}

function rotateCandidates(
	clusters: readonly ClusterView[],
	state: Director,
): ClusterView[] {
	const sorted = [...clusters].sort((a, b) => a.key.localeCompare(b.key));
	const others = sorted.filter((cluster) => cluster.key !== state.focusKey);
	if (!others.length) return [];

	const fresh = others.filter(
		(cluster) => !state.history.includes(cluster.key),
	);
	const pool = fresh.length ? fresh : others;
	const focusKey = state.focusKey;
	const after = focusKey
		? pool.filter((cluster) => cluster.key > focusKey)
		: pool;
	return [...after, ...pool.filter((cluster) => !after.includes(cluster))];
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
	cfg: CameraDirectorSettings,
): Director {
	let next = state;
	const current = clusters.find((cluster) => cluster.key === next.focusKey);

	if (current && current.representative !== next.focusEntity) {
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
	const canSwitch = !current || now - next.switchedAt >= cfg.minSwitchInterval;
	if (
		challenger &&
		canSwitch &&
		challenger.novelty > cfg.holdNovelty &&
		challenger.attention >=
			(current ? current.attention * cfg.preemptFactor : 0)
	) {
		return select(next, challenger, now, cfg);
	}

	if (current && now - next.slotAt < cfg.slot) return next;

	const candidates = rotateCandidates(clusters, next);
	if (candidates.length) return select(next, candidates[0]!, now, cfg);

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
	return next;
}
