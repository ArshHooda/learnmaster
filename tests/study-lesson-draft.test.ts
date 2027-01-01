import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { bindStudyLesson, clearStudyLessonDraft, readStudyLessonCard, readStudyLessonDraft, storeStudyLessonDraft } from "../components/study-lesson-draft.ts";

const original = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
let memory: Map<string, string>;
let refuseWrites: boolean;
beforeEach(() => {
	memory = new Map();
	refuseWrites = false;
	Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
		getItem: (key: string) => memory.get(key) ?? null,
		setItem: (key: string, value: string) => {
			if (refuseWrites) throw new DOMException("Quota exceeded", "QuotaExceededError");
			memory.set(key, value);
		},
		removeItem: (key: string) => { memory.delete(key); },
	} });
});
afterEach(() => {
	if (original) Object.defineProperty(globalThis, "sessionStorage", original);
	else Reflect.deleteProperty(globalThis, "sessionStorage");
});

test("Study draft survives repeated mounts, editing, and a failed send until handoff", () => {
	const draft = { card: "card-a", text: "Recall the lesson" };
	assert.equal(storeStudyLessonDraft(draft), true);
	assert.deepEqual(readStudyLessonDraft(), draft);
	assert.deepEqual(readStudyLessonDraft(), draft);
	const edited = { ...draft, text: "My edited lesson draft" };
	assert.equal(storeStudyLessonDraft(edited), true);
	assert.deepEqual(readStudyLessonDraft(), edited);
	refuseWrites = true;
	assert.equal(storeStudyLessonDraft({ ...draft, text: "Unsaved edit" }), false);
	assert.deepEqual(readStudyLessonDraft(), edited);
	refuseWrites = false;
	clearStudyLessonDraft();
	bindStudyLesson("chat_one", edited.card);
	assert.equal(readStudyLessonDraft(), undefined);
	assert.equal(readStudyLessonCard("chat_one"), edited.card);
	assert.equal(readStudyLessonCard("chat_other"), null);
});

test("failed replacement never mixes the next card with the previous draft", () => {
	const first = { card: "card-a", text: "Lesson A" };
	assert.equal(storeStudyLessonDraft(first), true);
	refuseWrites = true;
	assert.equal(storeStudyLessonDraft({ card: "card-b", text: "Lesson B" }), false);
	assert.deepEqual(readStudyLessonDraft(), first);
});

test("legacy draft restores and is removed after successful handoff", () => {
	memory.set("learnmaster-card", "old-card");
	memory.set("learnmaster-draft", "Old prompt");
	const draft = readStudyLessonDraft();
	assert.deepEqual(draft, { card: "old-card", text: "Old prompt" });
	assert.equal(storeStudyLessonDraft({ ...draft!, text: "" }), true);
	assert.deepEqual(readStudyLessonDraft(), { card: "old-card", text: "" });
	clearStudyLessonDraft();
	assert.equal(readStudyLessonDraft(), undefined);
	assert.equal(memory.size, 0);
});

test("storage denial and malformed drafts do not crash the tutor or Study", () => {
	memory.set("lm:lesson-draft", "{broken");
	assert.equal(readStudyLessonDraft(), undefined);
	Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get() { throw new DOMException("Denied", "SecurityError"); } });
	assert.equal(readStudyLessonDraft(), undefined);
	assert.equal(readStudyLessonCard("chat_one"), null);
	assert.equal(storeStudyLessonDraft({ card: "a", text: "Draft" }), false);
	assert.doesNotThrow(() => clearStudyLessonDraft());
	assert.doesNotThrow(() => bindStudyLesson("chat_one", "a"));
});
