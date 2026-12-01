export interface SessionScope extends Disposable {
	add<T extends Disposable>(value: T): T;
	defer(cleanup: () => void): void;
	dispose(): void;
	move(): () => void;
}

export function createSessionScope(): SessionScope {
	const cleanups: Array<() => void> = [];
	let active = true;

	const run = (owned: readonly (() => void)[]) => {
		let firstError: unknown;
		for (let i = owned.length - 1; i >= 0; i--) {
			try {
				owned[i]!();
			} catch (error) {
				firstError ??= error;
			}
		}
		if (firstError !== undefined) throw firstError;
	};

	const dispose = () => {
		if (!active) return;
		active = false;
		run(cleanups.splice(0));
	};

	return {
		add(value) {
			this.defer(() => value[Symbol.dispose]());
			return value;
		},
		defer(cleanup) {
			if (!active) {
				if (import.meta.env.DEV) {
					throw new Error("SessionScope is not active");
				}
				return;
			}
			cleanups.push(cleanup);
		},
		dispose,
		move() {
			active = false;
			const owned = cleanups.splice(0);
			let moved = false;
			return () => {
				if (moved) return;
				moved = true;
				run(owned);
			};
		},
		[Symbol.dispose]: dispose,
	};
}
