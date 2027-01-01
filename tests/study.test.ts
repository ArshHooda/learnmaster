import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { studyPrompt, reviewCard } from "../src/core/study.ts";

test("import, stale revisions, project handoff and review timing", async () => {
	process.env.LH_DATA_DIR = mkdtempSync(join(tmpdir(), "lm-test-"));
	const { updateStudy, readStudy } = await import("../src/server/study.ts");
	assert.equal(updateStudy({ type:"import", source:"Book", text:"# A\r\nFirst\n## B\nSecond" }).status, 200);
	const [a,b] = readStudy();
	assert.equal(b?.reference, "Second");
	assert.ok(a);
	const step = { type:"project", id:a.id, revision:0, answer:"Make a map" };
	assert.equal(updateStudy(step).status, 200);
	assert.equal(updateStudy(step).status, 409);
	assert.match(studyPrompt(readStudy()[0]!), /Make a map/);
	const attempt = { answer:"Example", at:1000, rating:"independent" as const, correction:"" };
	const pass = reviewCard(a, attempt);
	assert.equal(pass.due, 86401000);
	assert.equal(reviewCard(pass, attempt).level, 1);
	const miss = reviewCard(pass, {...attempt, rating:"again", correction:"Mixed up A and B"});
	assert.equal(miss.level, 0);
	assert.ok(miss.misconception);
	assert.equal(reviewCard(miss, {...attempt, at:miss.due, correction:"A differs from B"}).misconception, "");
});
