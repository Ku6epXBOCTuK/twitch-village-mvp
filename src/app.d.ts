import "unplugin-icons/types/svelte";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";

declare global {
	namespace App {
		interface Locals {
			viewersRepo: ViewersRepo;
			channel: string;
			canWriteViewers: boolean;
		}
	}
}

export {};
