import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { PATHS } from "../../config.ts";
import type { StudyCard } from "../core/study.ts";
import { writeFileAtomicSync } from "./atomic-write.ts";

const file = path.join(/* turbopackIgnore: true */ PATHS.data, "study.json");
const attempt = z.strictObject({
	at: z.int().nonnegative(), answer: z.string(), correction: z.string(),
	rating: z.enum(["again", "guided", "independent"]), lessonId: z.string().optional(),
});
const legacy = z.strictObject({
	id: z.uuid(), source: z.string(), topic: z.string(), reference: z.string(),
	level: z.int().min(0).max(5), due: z.int().nonnegative(), misconception: z.string(),
	project: z.array(z.string()).max(4), history: z.array(attempt),
});
export const retryMinutes = z.int().min(1).max(1440);
const schema = z.strictObject({
	schemaVersion: z.literal(1),
	cards: z.array(legacy.extend({ revision: z.int().nonnegative(), retryMinutes })),
});

export function decodeStudy(raw: unknown): StudyCard[] {
	const cards = Array.isArray(raw)
		? z.array(legacy).parse(raw).map(card => ({
			...card, revision: card.history.length + card.project.length, retryMinutes: 10,
		})) : schema.parse(raw).cards;
	if (new Set(cards.map(card => card.id)).size !== cards.length) throw Error("Duplicate study card IDs");
	return cards;
}

export function readStudy(): StudyCard[] {
	try { return decodeStudy(JSON.parse(fs.readFileSync(file, "utf8"))); }
	catch (err) {
		if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
		throw err;
	}
}

export function writeStudy(cards: StudyCard[]) {
	fs.mkdirSync(PATHS.data, { recursive: true });
	writeFileAtomicSync(file, JSON.stringify({ schemaVersion: 1, cards }), { mode: 0o600 });
}
