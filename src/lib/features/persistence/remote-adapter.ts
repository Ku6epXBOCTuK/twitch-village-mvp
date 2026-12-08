import { ResultAsync } from "neverthrow";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";
import type { Failure } from "#lib/failure.js";
import {
	viewersLoad,
	viewersSave,
} from "#lib/features/widget/widget.remote.js";
import type { ViewerTransport } from "./port.js";
import { toFailure } from "./remote-failure.js";

export class RemoteStorageAdapter implements ViewerTransport {
	load(): ResultAsync<ViewerRecord[], Failure> {
		return ResultAsync.fromPromise(viewersLoad(), (cause) =>
			toFailure(cause, "load"),
		);
	}

	save(
		viewers: readonly ViewerData[],
		writeId: string,
	): ResultAsync<ViewerRecord[], Failure> {
		return ResultAsync.fromPromise(
			viewersSave({ viewers: [...viewers], writeId }),
			(cause) => toFailure(cause, "save"),
		);
	}
}
