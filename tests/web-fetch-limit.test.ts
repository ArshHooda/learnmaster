import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createWebTools } from "../src/agent/tools/web.ts";
import { safeFetchOverride } from "../src/agent/tools/safe-fetch.ts";

const originalFetch = globalThis.fetch;
afterEach(() => {
	safeFetchOverride.current = undefined;
	globalThis.fetch = originalFetch;
});
const limit = 5 * 1024 * 1024;
const url = "https://example.com/fixture";
function stream(chunks: Uint8Array[], headers: Record<string, string>) {
	let index = 0, cancelled = false;
	const body = new ReadableStream<Uint8Array>({
		pull(controller) {
			if (index === chunks.length) return controller.close();
			controller.enqueue(chunks[index++]!);
		},
		cancel() { cancelled = true; },
	});
	return { response: new Response(body, { headers }), cancelled: () => cancelled };
}

test("web_fetch limits actual bytes without trusting a missing or inaccurate Content-Length", async () => {
	for (const contentLength of [undefined, "3"]) {
		const fixture = stream([new Uint8Array(limit), new Uint8Array(1), new Uint8Array(1)], {
			"content-type": "text/plain", ...(contentLength ? { "content-length": contentLength } : {}),
		});
		safeFetchOverride.current = async () => fixture.response;
		const out = await createWebTools(() => null).web_fetch!.execute!("limit", { url });
		assert.match(String(out.details).slice(0, 180), /Response too large/);
		assert.equal(fixture.cancelled(), true);
	}
});

test("web_fetch cancels a rejected advertised size before reading the whole response", async () => {
	const fixture = stream([new Uint8Array(1), new Uint8Array(1)], {
		"content-type": "text/plain", "content-length": String(limit + 1),
	});
	safeFetchOverride.current = async () => fixture.response;
	const out = await createWebTools(() => null).web_fetch!.execute!("header", { url });
	assert.match(String(out.details).slice(0, 180), /Response too large/);
	assert.equal(fixture.cancelled(), true);
});

test("web_fetch preserves UTF-8 characters split across chunks", async () => {
	const bytes = new TextEncoder().encode("Café and 日本語");
	const fixture = stream([bytes.slice(0, 4), bytes.slice(4, 7), bytes.slice(7)], { "content-type": "text/plain" });
	safeFetchOverride.current = async () => fixture.response;
	const out = await createWebTools(() => null).web_fetch!.execute!("utf8", { url });
	assert.match(String(out.details), /Café and 日本語/);
});

test("the fallback reader has the same actual byte bound", async () => {
	safeFetchOverride.current = async () => new Response("<html><body></body></html>", { headers: { "content-type": "text/html" } });
	const fixture = stream([new TextEncoder().encode("Markdown Content:\n" + "A".repeat(limit)), new Uint8Array(1), new Uint8Array(1)], { "content-type": "text/markdown" });
	globalThis.fetch = async () => fixture.response;
	const out = await createWebTools(() => null).web_fetch!.execute!("fallback", { url });
	assert.match(String(out.details).slice(0, 180), /Could not extract readable content/);
	assert.equal(fixture.cancelled(), true);
});


test("aborting the tool also aborts its in-flight request", async () => {
	const controller = new AbortController();
	let observed: AbortSignal | undefined;
	let ready!: () => void;
	const started = new Promise<void>(resolve => { ready = resolve; });
	let release!: () => void;
	safeFetchOverride.current = async (_url, init) => new Promise<Response>((resolve, reject) => {
		observed = init.signal ?? undefined;
		release = () => resolve(new Response("fixture", { headers: { "content-type": "text/plain" } }));
		observed?.addEventListener("abort", () => reject(observed!.reason), { once: true });
		ready();
	});
	const pending = createWebTools(() => null).web_fetch!.execute!("cancel", { url }, controller.signal).catch(() => undefined);
	await started;
	try {
		controller.abort();
		assert.equal(observed?.aborted, true);
	} finally {
		release();
		await pending;
	}
});
