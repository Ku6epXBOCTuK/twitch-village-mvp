import * as v from "valibot";

export const donorLoginSchema = v.pipe(
	v.string(),
	v.trim(),
	v.minLength(1),
	v.regex(/^\S+$/),
	v.toLowerCase(),
);

export type DonorLogin = v.InferOutput<typeof donorLoginSchema>;

export interface DonorLookup {
	has(login: DonorLogin): boolean;
}

export interface DonorRegistry extends DonorLookup {
	add(login: DonorLogin): void;
	remove(login: DonorLogin): void;
}

export function parseDonorLogin(raw: string): DonorLogin | null {
	const result = v.safeParse(donorLoginSchema, raw);
	return result.success ? result.output : null;
}
