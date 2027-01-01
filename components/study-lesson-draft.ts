/** Same-tab Study-to-tutor handoff. Store card and text together so a
 * quota failure cannot associate an older prompt with a different card.
 * The draft remains recoverable until a chat accepts its opening message. */
const draftKey = "lm:lesson-draft";
const legacyCardKey = "learnmaster-card";
const legacyTextKey = "learnmaster-draft";
const lessonKey = (id: string) => "lm:lesson:" + id;

export type StudyLessonDraft = { card: string; text: string };

export function readStudyLessonDraft(): StudyLessonDraft | undefined {
	try {
		const storage = globalThis.sessionStorage;
		const raw = storage.getItem(draftKey);
		if (raw !== null) {
			const draft: unknown = JSON.parse(raw);
			if (draft && typeof draft === "object" && "card" in draft && typeof draft.card === "string" && draft.card &&
				"text" in draft && typeof draft.text === "string") {
				return { card: draft.card, text: draft.text };
			}
			return undefined;
		}
		// Recover a pending handoff from a browser using the previous version.
		const card = storage.getItem(legacyCardKey);
		const text = storage.getItem(legacyTextKey);
		return card && text !== null ? { card, text } : undefined;
	} catch { return undefined; }
}

export function storeStudyLessonDraft(draft: StudyLessonDraft): boolean {
	try {
		const storage = globalThis.sessionStorage;
		const raw = JSON.stringify(draft);
		storage.setItem(draftKey, raw);
		return storage.getItem(draftKey) === raw;
	} catch { return false; }
}

export function clearStudyLessonDraft(): void {
	try {
		const storage = globalThis.sessionStorage;
		storage.removeItem(legacyCardKey);
		storage.removeItem(legacyTextKey);
		storage.removeItem(draftKey);
	} catch { /* The chat already owns its opening message. */ }
}

export function bindStudyLesson(chatId: string, card: string): void {
	try { globalThis.sessionStorage.setItem(lessonKey(chatId), card); }
	catch { /* Preserve the chat even if the optional return link cannot be stored. */ }
}

export function readStudyLessonCard(chatId: string): string | null {
	try { return globalThis.sessionStorage.getItem(lessonKey(chatId)); }
	catch { return null; }
}
