export interface FxMeta {
	size?: number[];
	origin?: number[];
	loop?: boolean;
}

export interface FxModule {
	meta: FxMeta;
}

export interface FxParams {
	seed?: number;
	palette?: string[];
	light?: number;
	focus?: number[];
	color?: string;
	options?: Record<string, unknown>;
}
