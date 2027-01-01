import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const root = mkdtempSync(join(tmpdir(), "lm-route-"));
process.env.LH_DATA_DIR = root;
after(() => rmSync(root, { recursive: true, force: true }));
const filepath = join(root, "study.json");
const request = (body: string, contentType = "application/json") => new Request("http://localhost/api/study", {
	method: "POST", headers: { "Content-Type": contentType }, body,
});

test("Study HTTP route protects records, accepts JSON media types and rejects invalid/stale changes", async () => {
	const { GET, POST } = await import("../app/api/study/route.ts");
	const readEmpty = GET();
	assert.equal(readEmpty.status, 200);
	assert.equal(readEmpty.headers.get("cache-control"), "no-store");
	assert.deepEqual(await readEmpty.json(), []);
	const invalid = await POST(request("broken"));
	assert.equal(invalid.status, 400);
	assert.equal(invalid.headers.get("cache-control"), "no-store");
	const wrongType = await POST(request("{}", "text/plain"));
	assert.equal(wrongType.status, 415);
	assert.ok((await wrongType.json()).error);
	const imported = await POST(request(JSON.stringify({ type: "import", source: "Book", text: "# Concept\nReference" }), "Application/JSON; charset=utf-8"));
	assert.equal(imported.status, 200);
	assert.equal(imported.headers.get("cache-control"), "no-store");
	const { firstId } = await imported.json();
	const snapshot = readFileSync(filepath, "utf8");
	const update = { type: "import", source: "Book", text: "# Concept\nChanged" };
	assert.equal((await POST(request(JSON.stringify(update)))).status, 409);
	assert.equal(readFileSync(filepath, "utf8"), snapshot);
	assert.equal((await POST(request(JSON.stringify({ ...update, known: { [firstId]: 0 } })))).status, 200);
	assert.equal((await GET().json())[0].reference, "Changed");
	assert.equal((await POST(request(JSON.stringify({ type: "project", id: firstId, revision: 0, answer: "Stale" })))).status, 409);
	writeFileSync(filepath, "broken");
	const storageFailure = GET();
	assert.equal(storageFailure.status, 500);
	assert.equal(storageFailure.headers.get("cache-control"), "no-store");
	assert.equal((await POST(request(JSON.stringify(update)))).status, 500);
	assert.equal(readFileSync(filepath, "utf8"), "broken");
});
