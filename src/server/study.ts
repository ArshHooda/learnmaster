import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { PATHS } from "../../config.ts";
import { writeFileAtomicSync } from "../store/atomic-write.ts";
import { reviewCard, stages, studySections, type StudyCard } from "../core/study.ts";

const required = z.string().trim().min(1).max(5000);
const edit = { id: z.uuid(), revision: z.int().nonnegative() };
const action = z.discriminatedUnion("type", [
	z.object({ type: z.literal("import"), source: required, text: z.string().trim().min(1).max(100000) }),
	z.object({ type: z.literal("project"), ...edit, answer: required }),
	z.object({ type: z.literal("review"), ...edit, answer: required, correction: z.string().trim().max(5000),
		rating: z.enum(["again", "guided", "independent"]) }),
]);

const file = path.join(/* turbopackIgnore: true */ PATHS.data, "study.json");
export function readStudy(): StudyCard[] {
	try { return JSON.parse(fs.readFileSync(file, "utf8")); }
	catch (err) {
		if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
		throw err;
	}
}

export function updateStudy(input: unknown) {
	const parsed = action.safeParse(input);
	if (!parsed.success) return { error: "Check the required fields and length limits.", status: 400 };
	const data = parsed.data;
	const cards = readStudy();
	if (data.type === "import") {
		const sections = studySections(data.text);
		if (!sections.length || sections.length > 200 || sections.some(s => s.topic.length > 250))
			return { error: "Use up to 200 headings of 250 characters each.", status: 400 };
		for (const section of sections) {
			cards.push({ ...section, source: data.source, id: crypto.randomUUID(), history: [],
				project: [], level: 0, due: 0, misconception: "" });
		}
	} else {
		const card = cards.find(c => c.id === data.id);
		if (!card || card.project.length + card.history.length !== data.revision)
			return { error: "This card changed. Reload before saving.", status: 409 };
		if (data.type === "project") {
			if (card.project.length >= stages.length) return { error: "Project complete.", status: 409 };
			card.project.push(data.answer);
		} else {
			const { answer, correction, rating } = data;
			if ((rating === "again" || (card.misconception && rating === "independent")) && !correction)
				return { error: "Describe the confusion or explain your correction.", status: 400 };
			Object.assign(card, reviewCard(card, { answer, correction, rating, at: Date.now() }));
		}
	}
	fs.mkdirSync(PATHS.data, { recursive: true });
	writeFileAtomicSync(file, JSON.stringify(cards), { mode: 0o600 });
	return { cards, status: 200 };
}
