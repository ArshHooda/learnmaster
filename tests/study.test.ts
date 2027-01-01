import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { studyPrompt, studySections, reviewCard } from "../src/core/study.ts";

const root = mkdtempSync(join(tmpdir(), "lm-test-"));
process.env.LH_DATA_DIR = root;
const file = join(root, "study.json");

test("only document headings start cards, preserving code and nested headings", () => {
	const body = [
		"```py", "# comment", "print(42)", "```",
		"~~~sh", "# another comment", "~~~",
		"> # quoted", "", "    # indented", "", "- # list heading",
	].join("\n");
	const notes = ["---", "title: Course", "# metadata", "---", "Introduction", "",
		"# Loops", body, "## Next", "Example"].join("\n");
	assert.deepEqual(studySections(notes.replaceAll("\n", "\r\n")), [
		{ topic: "Loops", reference: body },
		{ topic: "Next", reference: "Example" },
	]);
});

test("plain text keeps its first-line title, and metadata or code alone creates no cards", () => {
	assert.deepEqual(studySections("\uFEFF---\ntitle: Notes\n---\nTitle\nExplanation"),
		[{ topic: "Title", reference: "Explanation" }]);
	assert.deepEqual(studySections("---\ntitle: Notes\n---"), []);
	assert.deepEqual(studySections("    # code only"), []);
	assert.deepEqual(studySections("```py\n# comment\n```"), []);
	assert.deepEqual(studySections("Intro\n\nTopic\n=====\nNotes\n## End ##"),
		[{ topic: "Topic", reference: "Notes" }, { topic: "End", reference: "" }]);
});

test("import, stale revisions, project handoff and review timing", async () => {
	const { updateStudy, readStudy } = await import("../src/server/study.ts");
	assert.equal(updateStudy({ type:"import", source:"Book", text:"    # code only" }).status, 400);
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
	const early = { ...attempt, at: 2000, correction: "Nothing confused me" };
	const correct = reviewCard(pass, early);
	assert.equal(correct.misconception, "");
	assert.doesNotMatch(studyPrompt(correct), /Nothing confused me/);
	const guided = reviewCard(pass, { ...early, rating:"guided", correction:"Mixed up the terms" });
	assert.equal(guided.misconception, "Mixed up the terms");
	assert.equal(reviewCard(guided, early).misconception, guided.misconception);
	const miss = reviewCard(pass, {...attempt, rating:"again", correction:"Mixed up A and B"});
	assert.equal(miss.level, 0);
	assert.ok(miss.misconception);
	assert.equal(reviewCard(miss, {...attempt, at:miss.due, correction:"A differs from B"}).misconception, "");
});

test("legacy cards migrate without losing progress, re-import updates in place, stale writes fail", async () => {
	const { updateStudy, readStudy } = await import("../src/server/study.ts");
	const id = crypto.randomUUID();
	const original = { id, topic: "Café prices", source: "Class.md", reference: "Before",
		level: 4, due: 120, project: ["Decided"], misconception: "tax", history: [
			{ at: 1, answer: "Example", correction: "", rating: "independent" },
		] };
	writeFileSync(file, JSON.stringify([original]));
	assert.equal(readStudy()[0]?.revision, 2);
	const data = { type: "import", source: "CLASS.md", text: "# CAFE\u0301    prices\nAfter\n# New\nHello", known: { [id]: 2 } };
	assert.equal(updateStudy(data).status, 200);
	assert.equal(JSON.parse(readFileSync(file, "utf8")).schemaVersion, 1);
	assert.deepEqual(readStudy()[0], { ...original, revision: 3, reference: "After", retryMinutes: 10 });
	const repeated = updateStudy(data);
	assert.ok("unchanged" in repeated);
	assert.equal(repeated.unchanged, 2);
	assert.equal(readStudy().length, 2);
	const snapshot = readFileSync(file, "utf8");
	assert.equal(updateStudy({ ...data, text: "# Café prices\nOld" }).status, 409);
	assert.equal(updateStudy({ type: "import", source: "Class.md", text: "# Café prices\nBlind overwrite" }).status, 409);
	assert.equal(updateStudy({ ...data, text: "# New before conflict\nTemporary\n# Café prices\nOld" }).status, 409);
	assert.equal(updateStudy({ ...data, text: "# x\nOne\n# X\nTwo" }).status, 400);
	assert.equal(updateStudy({ type:"project", id, revision:2, answer:"stale" }).status, 409);
	assert.equal(readFileSync(file, "utf8"), snapshot);
});

test("lapses, retry preferences and one guided attempt per session", async () => {
	const { updateStudy, readStudy } = await import("../src/server/study.ts");
	const data = { type:"import", source:"Biology", text:"# Cells" };
	const imported = updateStudy(data);
	assert.ok("firstId" in imported && imported.firstId);
	const id = imported.firstId;
	const card = readStudy().find(c => c.id === id)!;
	const miss = reviewCard({ ...card, level:5, retryMinutes:30 },
		{ rating:"again", at:1000, answer:"example", correction:"mixed up" });
	assert.equal(miss.level, 4);
	assert.equal(miss.due, 1801000);
	assert.equal(updateStudy({ type:"retry", id, revision:0, retryMinutes:0 }).status, 400);
	assert.equal(updateStudy({ type:"retry", id, revision:0, retryMinutes:20 }).status, 200);
	const lesson = { type:"review", id, revision:1, answer:"takeaway", correction:"", rating:"guided", lessonId:"chat_sample" };
	assert.equal(updateStudy({ ...lesson, rating:"independent" }).status, 409);
	assert.equal(updateStudy(lesson).status, 200);
	assert.equal(updateStudy({ ...lesson, revision:2 }).status, 409);
	const saved = readStudy().find(c => c.id === id)!;
	assert.equal(saved.history.length, 1);
	assert.equal(saved.due - saved.history[0]!.at, 1200000);
});

test("invalid or newer documents are never overwritten", async () => {
	const { updateStudy } = await import("../src/server/study.ts");
	for (const text of ['{"schemaVersion":2,"cards":[]}', "[{}]", "broken"]) {
		writeFileSync(file, text);
		assert.throws(() => updateStudy({ type:"import", source:"Book", text:"# Section" }));
		assert.equal(readFileSync(file, "utf8"), text);
	}
});
