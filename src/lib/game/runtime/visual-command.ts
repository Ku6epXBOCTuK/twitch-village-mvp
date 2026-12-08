export const FX_IDS = ["fire/campfire", "transitions/star-iris"] as const;

export type FxId = (typeof FX_IDS)[number];

export type VisualCommand =
	| { readonly op: "shade"; readonly alpha: number }
	| {
			readonly op: "fx";
			readonly id: FxId;
			readonly fit: "screen" | "world";
			readonly focus?: boolean;
	  };
