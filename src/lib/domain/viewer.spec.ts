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
	mergeViewerRecord,
	parseViewerRecords,
	shouldReplace,
	toViewerProfile,
	upsertViewerRecords,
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

	it("replaces a record only when the incoming version is not older", () => {
		expect(shouldReplace(undefined, record)).toBe(true);
		expect(shouldReplace(record, { ...record, revision: 41 })).toBe(false);
		expect(shouldReplace(record, { ...record, revision: 42 })).toBe(true);
		expect(shouldReplace(record, { ...record, revision: 43 })).toBe(true);
	});

	it("upserts records by user and keeps the ones absent from the batch", () => {
		const idle = { ...record, userId: "u2", user: "bob", login: "bob" };
		const incoming = { ...record, user: "alice2", revision: 43 };

		expect(
			upsertViewerRecords([record, idle], [incoming, { ...idle, revision: 1 }]),
		).toEqual([incoming, idle]);
	});

	it("mergeViewerRecord keeps the previous record when incoming is older", () => {
		expect(mergeViewerRecord(record, { ...record, revision: 41 })).toBe(record);
	});

	it("mergeViewerRecord preserves previous state for a profile-only update", () => {
		const prev: ViewerRecord = {
			...record,
			state: { version: 1, job: "mine" },
		};
		const incoming: ViewerRecord = {
			...record,
			user: "alice2",
			revision: 43,
		};

		expect(mergeViewerRecord(prev, incoming)).toEqual({
			...incoming,
			state: { version: 1, job: "mine" },
		});
	});

	it("mergeViewerRecord takes explicit incoming state", () => {
		const prev: ViewerRecord = {
			...record,
			state: { version: 1, job: "mine" },
		};
		const incoming: ViewerRecord = {
			...record,
			state: { version: 1 },
			revision: 43,
		};

		expect(mergeViewerRecord(prev, incoming)).toEqual(incoming);
	});

	it("mergeViewerRecord returns incoming when there is no previous record", () => {
		const incoming: ViewerRecord = { ...record, revision: 43 };
		expect(mergeViewerRecord(undefined, incoming)).toBe(incoming);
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
