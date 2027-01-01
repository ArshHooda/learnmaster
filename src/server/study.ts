import { z } from "zod";
import { readStudy, retryMinutes, writeStudy } from "../store/study.ts";
import { reviewCard, stages, studyKey, studySections, type StudyCard } from "../core/study.ts";

export { readStudy };
const required = z.string().trim().min(1).max(5000);
const edit = { id: z.uuid(), revision: z.int().nonnegative() };
const action = z.discriminatedUnion("type", [
	z.object({ type: z.literal("import"), source: required, text: z.string().min(1).max(100000),
		// Browser snapshot for detecting another tab's edits to the same material.
		known: z.record(z.uuid(), z.int().nonnegative()).optional() }),
	z.object({ type: z.literal("project"), ...edit, answer: required }),
	z.object({ type: z.literal("retry"), ...edit, retryMinutes }),
	z.object({ type: z.literal("review"), ...edit, answer: required, correction: z.string().trim().max(5000),
		rating: z.enum(["again", "guided", "independent"]),
		lessonId: z.string().regex(/^chat_[A-Za-z0-9_-]{1,100}$/).optional() }),
]);

const conflict = { error: "This card changed in another tab. Reload before saving.", status: 409 };

// Keep read / compare / replace synchronous on the single local Node server.
export function updateStudy(input: unknown) {
	const parsed = action.safeParse(input);
	if (!parsed.success) return { error: "Check the required fields and length limits.", status: 400 };
	const data = parsed.data;
	const cards = readStudy();
	if (data.type === "import") {
		const sections = studySections(data.text);
		if (!sections.length) return { error: "Add a Markdown heading or a plain-text title.", status: 400 };
		if (sections.length > 200 || sections.some(s => s.topic.length > 250))
			return { error: "Use up to 200 headings of 250 characters each.", status: 400 };
		const index = new Map<string, StudyCard | null>();
		for (const card of cards) {
			const key = studyKey(card.source, card.topic);
			index.set(key, index.has(key) ? null : card);
		}
		const seen = new Set<string>();
		let added = 0, updated = 0, firstId = "";
		for (const section of sections) {
			const key = studyKey(data.source, section.topic);
			const existing = index.get(key);
			if (seen.has(key) || existing === null)
				return { error: "Duplicate heading “" + section.topic + "”. Use distinct headings or a different source name.", status: 400 };
			seen.add(key);
			if (existing) {
				if (existing.reference !== section.reference) {
					if (data.known && data.known[existing.id] !== existing.revision) return conflict;
					existing.reference = section.reference;
					existing.revision++;
					updated++;
				}
				firstId ||= existing.id;
			} else {
				const id = crypto.randomUUID();
				cards.push({ ...section, source: data.source, id, revision: 0, retryMinutes: 10,
					history: [], project: [], level: 0, due: 0, misconception: "" });
				firstId ||= id;
				added++;
			}
		}
		if (added || updated) writeStudy(cards);
		return { cards, firstId, added, updated, unchanged: sections.length - added - updated, status: 200 };
	}

	const card = cards.find(c => c.id === data.id);
	if (!card || card.revision !== data.revision) return conflict;
	if (data.type === "retry") {
		card.retryMinutes = data.retryMinutes;
	} else if (data.type === "project") {
		if (card.project.length >= stages.length) return { error: "Project complete.", status: 409 };
		card.project.push(data.answer);
	} else {
		const { answer, correction, rating, lessonId } = data;
		if (lessonId && (rating !== "guided" || cards.some(c => c.history.some(h => h.lessonId === lessonId))))
			return { error: "This lesson can only be recorded once, as guided practice.", status: 409 };
		if ((rating === "again" || (card.misconception && rating === "independent")) && !correction)
			return { error: "Describe the confusion or explain your correction.", status: 400 };
		Object.assign(card, reviewCard(card, { answer, correction, rating, at: Date.now(), lessonId }));
	}
	card.revision++;
	writeStudy(cards);
	return { cards, status: 200 };
}
