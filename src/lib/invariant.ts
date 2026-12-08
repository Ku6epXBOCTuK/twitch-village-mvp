export function invariant(
	condition: unknown,
	message: string,
): asserts condition {
	if (!condition) throw new Error(`Invariant violated: ${message}`);
}

export function assertNever(value: never, message = "Unhandled case"): never {
	throw new Error(`${message}: ${String(value)}`);
}
