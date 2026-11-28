import { describe, expect, it } from "vitest";
import { QueuedStoragePort } from "./queued-port.js";

class TestPort extends QueuedStoragePort {
	writes: unknown[] = [];
	keys: string[] = [];
	maxConcurrent = 0;
	failNext = false;
	private active = 0;

	protected async read(key: string): Promise<unknown> {
		return `stored:${key}`;
	}

	protected async write(key: string, value: unknown): Promise<void> {
		this.active += 1;
		this.maxConcurrent = Math.max(this.maxConcurrent, this.active);
		await Promise.resolve();
		if (this.failNext) {
			this.failNext = false;
			this.active -= 1;
			throw new Error("write failed");
		}
		this.keys.push(key);
		this.writes.push(value);
		this.active -= 1;
	}
}

describe("QueuedStoragePort", () => {
	it("sends only the latest snapshot of a burst", async () => {
		const port = new TestPort();

		await Promise.all([
			port.save("viewers", 1),
			port.save("viewers", 2),
			port.save("viewers", 3),
		]);

		expect(port.writes).toEqual([3]);
		expect(port.maxConcurrent).toBe(1);
	});

	it("delegates reads to the transport", async () => {
		const port = new TestPort();

		const loaded = await port.load("settings");

		expect(loaded.isOk() ? loaded.value : null).toBe("stored:settings");
	});

	it("keeps writing after the queue drained", async () => {
		const port = new TestPort();

		await port.save("viewers", 1);
		await port.save("viewers", 2);

		expect(port.writes).toEqual([1, 2]);
		expect(port.maxConcurrent).toBe(1);
	});

	it("keeps saving after a failed write", async () => {
		const port = new TestPort();
		port.failNext = true;

		const first = await port.save("viewers", 1);
		const second = await port.save("viewers", 2);

		expect(first.isErr()).toBe(true);
		expect(second.isOk()).toBe(true);
		expect(port.writes).toEqual([2]);
	});

	it("drains other keys after a failed write", async () => {
		const port = new TestPort();
		port.failNext = true;

		const [first, second] = await Promise.all([
			port.save("a", 1),
			port.save("b", 2),
		]);

		expect(first.isErr()).toBe(true);
		expect(second.isOk()).toBe(true);
		expect(port.keys).toEqual(["b"]);
		expect(port.writes).toEqual([2]);
	});

	it("coalesces snapshots per key", async () => {
		const port = new TestPort();

		await Promise.all([port.save("a", 1), port.save("b", 2)]);

		expect(port.keys).toEqual(["a", "b"]);
		expect(port.writes).toEqual([1, 2]);
	});
});
