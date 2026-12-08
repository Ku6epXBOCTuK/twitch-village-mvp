import * as v from "valibot";
import { describe, expect, it } from "vitest";
import {
	chatMessageSchema,
	parseViewerProfile,
	profileContentKey,
	toViewerIdentity,
	type ViewerProfile,
	viewerIdentitySchema,
	viewerProfileSchema,
} from "./viewer.js";
import {
	mergeViewerData,
	parseViewerRecords,
	toViewerProfile,
	type ViewerRecord,
	viewerDataInputSchema,
	viewerRecordContentKey,
} from "./viewer-record.js";

const profile: ViewerProfile = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000,
};

const record: ViewerRecord = { ...profile, revision: 42 };

describe("viewer contract", () => {
	it("derives profile and chat fields from the identity schema", () => {
		expect(Object.keys(viewerProfileSchema.entries)).toEqual([
			...Object.keys(viewerIdentitySchema.entries),
			"lastSeen",
			"bot",
		]);
		expect(Object.keys(chatMessageSchema.entries)).toEqual([
			...Object.keys(viewerIdentitySchema.entries),
			"channel",
			"text",
			"isMod",
		]);
	});

	it("builds the content key from schema fields", () => {
		expect(profileContentKey(profile)).toBe(
			JSON.stringify(
				Object.keys(viewerProfileSchema.entries).map(
					(key) => profile[key as keyof ViewerProfile],
				),
			),
		);
	});

	it("strips the version when converting a record to a profile", () => {
		expect(toViewerProfile(record)).toEqual(profile);
	});

	it("keeps viewer state in the record content key", () => {
		const withJob: ViewerRecord = {
			...record,
			state: { version: 1, job: "chop" },
		};
		expect(viewerRecordContentKey(record)).not.toBe(
			viewerRecordContentKey(withJob),
		);
	});

	it("projects a chat message onto the identity", () => {
		const message = { ...profile, channel: "c1", text: "hi", isMod: false };

		expect(toViewerIdentity(message)).toEqual({
			userId: "u1",
			user: "alice",
			login: "alice",
		});
	});

	it("mergeViewerData preserves stored state for a profile-only update", () => {
		const stored: ViewerRecord = {
			...record,
			state: { version: 1, job: "mine" },
		};
		const incoming = { ...profile, user: "alice2" };

		expect(mergeViewerData(stored, incoming)).toEqual({
			...incoming,
			state: { version: 1, job: "mine" },
		});
	});

	it("mergeViewerData takes explicit incoming state", () => {
		const stored: ViewerRecord = {
			...record,
			state: { version: 1, job: "mine" },
		};
		const incoming = { ...profile, state: { version: 1 } as const };

		expect(mergeViewerData(stored, incoming)).toEqual(incoming);
	});

	it("mergeViewerData returns incoming when there is no stored record", () => {
		const incoming = {
			...profile,
			state: { version: 1, job: "chop" } as const,
		};
		expect(mergeViewerData(undefined, incoming)).toBe(incoming);
	});

	it("rejects unknown fields in a remote record", () => {
		expect(
			v.safeParse(viewerDataInputSchema, { ...profile, extra: true }).success,
		).toBe(false);
	});

	it("rejects a client-supplied revision", () => {
		expect(
			v.safeParse(viewerDataInputSchema, { ...profile, revision: 42 }).success,
		).toBe(false);
	});

	it("accepts profile data without a revision", () => {
		expect(v.safeParse(viewerDataInputSchema, profile).success).toBe(true);
	});

	it("drops invalid records when decoding storage", () => {
		expect(parseViewerRecords([record, { userId: "bad" }])).toEqual([record]);
	});

	it("accepts a record with viewer state", () => {
		const withState: ViewerRecord = {
			...record,
			state: { version: 1, job: "mine" },
		};
		expect(parseViewerRecords([withState])).toEqual([withState]);
	});

	it("accepts a record with fish job state", () => {
		const withState: ViewerRecord = {
			...record,
			state: { version: 1, job: "fish" },
		};
		expect(parseViewerRecords([withState])).toEqual([withState]);
	});

	it("drops a record with invalid viewer state", () => {
		expect(
			parseViewerRecords([{ ...record, state: { version: 1, job: "fly" } }]),
		).toEqual([]);
	});

	it("rejects a malformed profile from storage", () => {
		expect(
			parseViewerProfile({ ...profile, lastSeen: "yesterday" }),
		).toBeNull();
	});
});
