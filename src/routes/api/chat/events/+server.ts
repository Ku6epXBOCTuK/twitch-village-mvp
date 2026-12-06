import type { RequestHandler } from "./$types";

const HEADERS = {
	"content-type": "text/event-stream",
	"cache-control": "no-cache",
	connection: "keep-alive",
};

export const GET: RequestHandler = ({ locals, request }) => {
	const encoder = new TextEncoder();
	let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
	let stop = () => {};
	let closed = false;

	const detach = () => {
		stop();
		request.signal.removeEventListener("abort", close);
	};
	const close = () => {
		if (closed) return;
		closed = true;
		detach();
		controller?.close();
	};

	const stream = new ReadableStream<Uint8Array>({
		start(current) {
			controller = current;
			stop = locals.chatEvents.subscribe((event) => {
				if (closed) return;
				current.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
			});
			request.signal.addEventListener("abort", close, { once: true });
		},
		cancel() {
			if (closed) return;
			closed = true;
			detach();
		},
	});

	return new Response(stream, { headers: HEADERS });
};
