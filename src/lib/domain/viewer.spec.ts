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
	mergeRecord,
	parseViewerRecords,
	toViewerProfile,
	type ViewerRecord,
	viewerRecordInputSchema,
} from "./viewer-record.js";

const profile: ViewerProfile = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000,
};

const record: ViewerRecord = { ...profile, updatedAt: 42 };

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

	it("projects a chat message onto the identity", () => {
		const message = { ...profile, channel: "c1", text: "hi", isMod: false };

		expect(toViewerIdentity(message)).toEqual({
			userId: "u1",
			user: "alice",
			login: "alice",
		});
	});

	it("keeps the version for unchanged content and bumps it on change", () => {
		expect(mergeRecord(record, profile, 99)).toBe(record);
		expect(mergeRecord(record, { ...profile, user: "bob" }, 99)).toEqual({
			...profile,
			user: "bob",
			updatedAt: 99,
		});
	});

	it("rejects unknown fields in a remote record", () => {
		expect(
			v.safeParse(viewerRecordInputSchema, { ...record, extra: true }).success,
		).toBe(false);
	});

	it("drops invalid records when decoding storage", () => {
		expect(parseViewerRecords([record, { userId: "bad" }])).toEqual([record]);
	});

	it("rejects a malformed profile from storage", () => {
		expect(
			parseViewerProfile({ ...profile, lastSeen: "yesterday" }),
		).toBeNull();
	});
});
