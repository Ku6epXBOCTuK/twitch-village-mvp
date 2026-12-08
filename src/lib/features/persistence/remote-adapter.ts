import { ResultAsync } from "neverthrow";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";
import {
	viewersLoad,
	viewersSave,
} from "#lib/features/widget/widget.remote.js";
import {
	type StorageError,
	toStorageError,
	type ViewerTransport,
} from "./port.js";

export class RemoteStorageAdapter implements ViewerTransport {
	load(): ResultAsync<ViewerRecord[], StorageError> {
		return ResultAsync.fromPromise(viewersLoad(), toStorageError("load"));
	}

	save(
		viewers: readonly ViewerData[],
		writeId: string,
	): ResultAsync<ViewerRecord[], StorageError> {
		return ResultAsync.fromPromise(
			viewersSave({ viewers: [...viewers], writeId }),
			toStorageError("save"),
		);
	}
}
