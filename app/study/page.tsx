"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, GraduationCap, Plus, ArrowRight } from "lucide-react";
import { stages, studyPrompt, type StudyCard } from "@/src/core";
import { SidebarToggle } from "@/components/sidebar";
import { readStudyLessonCard, storeStudyLessonDraft } from "@/components/study-lesson-draft";
import { useProjectDraft } from "./project-draft";
import "./study.css";

const example = "# Opportunity cost\nThe value of the best alternative you give up when choosing an option.\n\n# Sunk cost\nA cost already incurred that cannot be recovered. It should not affect a forward-looking choice.";

export default function Study() {
	const [cards, setCards] = useState<StudyCard[]>([]);
	const [id, select] = useState("");
	const [now, tick] = useState(0);
	const [busy, lock] = useState(true);
	const saving = useRef(false);
	const [error, warn] = useState("");
	const [source, label] = useState("");
	const [notes, edit] = useState("");
	const [answer, write] = useState("");
	const [correction, explain] = useState("");
	const [shown, reveal] = useState(false);
	const [notice, notify] = useState("");
	const [lesson, setLesson] = useState("");
	const [takeaway, setTakeaway] = useState("");
	const [tab, view] = useState("Recall");
	const queue = [...cards].sort((a,b) => a.due-b.due);
	const due = queue.filter(c => c.due <= now);
	const card = cards.find(c => c.id === id);
	const stage = card && stages[card.project.length];
	const project = useProjectDraft(card && stage ? "lm:project:" + card.id + ":" + card.project.length : "");

	function dismissLesson() {
		setLesson(""); setTakeaway("");
		if (location.search) history.replaceState(null, "", "/study");
	}

	function open(next = "") {
		select(next); write(""); explain(""); reveal(false); view("Recall"); warn(""); notify("");
		dismissLesson();
	}
	useEffect(() => {
		const timer = setInterval(() => tick(Date.now()), 15000);
		tick(Date.now());
		const controller = new AbortController();
		fetch("/api/study", { signal: controller.signal }).then(r => {
			if (!r.ok) throw Error();
			return r.json();
		}).then((data: StudyCard[]) => {
			if (controller.signal.aborted) return;
			setCards(data);
			const params = new URLSearchParams(location.search);
			const linked = data.find(c => c.id === params.get("card"));
			const chat = params.get("lesson");
			select(linked?.id ?? [...data].sort((a,b) => a.due-b.due)[0]?.id ?? "");
			if (linked && chat && readStudyLessonCard(chat) === linked.id) {
				if (linked.history.some(h => h.lessonId === chat)) notify("Lesson already recorded.");
				else setLesson(chat);
			}
		}).catch(() => {
			if (!controller.signal.aborted) warn("Could not load study records. Check study.json and reload.");
		}).finally(() => { if (!controller.signal.aborted) lock(false); });
		return () => { controller.abort(); clearInterval(timer); };
	}, []);

	async function save(type: "import" | "project" | "review" | "retry" | "lesson", rating?: string, retryMinutes?: number) {
		if (saving.current) return;
		saving.current = true;
		lock(true); warn(""); notify("");
		try {
			const res = await fetch("/api/study", { method:"POST", headers:{"Content-Type":"application/json"},
				body: JSON.stringify(type === "import"
					? { type, source, text: notes, known: Object.fromEntries(cards.map(c => [c.id, c.revision])) }
					: type === "lesson"
						? { type: "review", id, revision: card?.revision, lessonId: lesson, rating: "guided", correction: "", answer: takeaway }
						: { type, id, revision: card?.revision, retryMinutes,
							answer: type === "project" ? project.text : answer, correction, rating }) });
			const result = await res.json();
			if (!res.ok) return warn(result.error);
			setCards(result.cards); tick(Date.now());
			if (type === "import") {
				open(result.firstId); edit(""); label("");
				notify(result.added + " added · " + result.updated + " updated · " + result.unchanged + " unchanged");
			}
			if (type === "lesson") {
				dismissLesson(); view("History");
				notify("Guided practice recorded. Review independently when due.");
			}
			if (type === "project") project.clear();
			if (type === "review") open(due.find(c => c.id !== id)?.id ?? id);
		} catch { warn("Save could not be confirmed. Reload to check your records."); }
		finally { saving.current = false; lock(false); }
	}

	return <main className="lm">
		<header><SidebarToggle/><GraduationCap size={26}/> LearnMaster <span>Study</span></header>
		<h1>Study desk</h1>
		<p>{due.length} ready for review · {cards.length} concepts · {cards.filter(c => c.misconception).length} open questions</p>
		<fieldset disabled={busy}>
			<aside>
				<button className="primary" onClick={() => open()}><Plus size={16}/> Add material</button>
				{queue.map(c => <button key={c.id} aria-pressed={id === c.id} onClick={() => open(c.id)}>
					<strong>{c.topic}</strong><small>{c.source} · {c.level}/5 · {c.due <= now ? "Ready" : new Date(c.due).toLocaleString()}</small>
				</button>)}
			</aside>
			<section>
			{error && <p role="alert">{error}</p>}
			{notice && <small role="status">{notice}</small>}
			{!card ? <>
				<BookOpen/><h2>Turn notes into questions</h2>
				<p>Use a Markdown heading for each concept. The text below it becomes your answer key. Reusing a source and heading updates the notes and keeps your progress.</p>
				<input aria-label="Source" placeholder="Book, chapter or source" maxLength={250} value={source} onChange={e => label(e.target.value)}/>
				<textarea aria-label="Notes" rows={8} placeholder={example} value={notes} maxLength={100000} onChange={e => edit(e.target.value)}/>
				<input aria-label="Load text file" type="file" accept=".md,.txt" onChange={async e => {
					const file = e.target.files?.[0];
					e.target.value = "";
					if (!file || saving.current) return;
					if (file.size > 100000) return warn("Choose a file up to 100 KB.");
					saving.current = true;
					lock(true);
					try {
						const text = await file.text();
						label(file.name); edit(text); warn("");
					} catch { warn("Could not read the file. Try selecting it again."); }
					finally { saving.current = false; lock(false); }
				}}/>
				<footer><button className="primary" disabled={!source.trim() || !notes.trim()} onClick={() => save("import")}>Create cards <ArrowRight size={16}/></button>
				<button onClick={() => { label("Economics"); edit(example); }}>Try sample notes</button></footer>
			</> : <>
				<small>{card.source} · Self-rated level {card.level}/5</small>
				<h2>{card.topic}</h2>
				{lesson && <article>
					<label>What did you learn from the tutor?
						<textarea maxLength={5000} value={takeaway} onChange={e => setTakeaway(e.target.value)}/>
					</label>
					<small>Guided practice keeps your level and schedules a retry in {card.retryMinutes} minutes.</small>
					<footer><button disabled={!takeaway.trim()} onClick={() => save("lesson")}>Record guided practice</button>
					<button onClick={dismissLesson}>Skip</button></footer>
				</article>}
				<nav>{["Recall","Project","History"].map(t => <button key={t} aria-pressed={tab === t} onClick={() => view(t)}>{t}</button>)}</nav>
				{tab === "Recall" && <>
					<p>{card.due > now ? "Early practice · Next review " + new Date(card.due).toLocaleString() : "Ready for review"}</p>
					<label className="retry">Retry after a miss or help
						<select value={card.retryMinutes} onChange={e => save("retry", undefined, Number(e.target.value))}>
							{[...new Set([5,10,20,30,60,card.retryMinutes])].sort((a,b) => a-b).map(m => <option key={m} value={m}>{m} min</option>)}
						</select>
					</label>
					<label>{card.misconception ? "Explain the idea again and give a counterexample to your earlier reasoning." : "Explain this in your own words and give a new example."}
					<textarea rows={4} maxLength={5000} value={answer} readOnly={shown} onChange={e => write(e.target.value)}/></label>
					{!shown ? <button className="primary" disabled={!answer.trim()} onClick={() => reveal(true)}>Check against notes</button> : <>
						<article>{card.reference || "No answer key. Verify your explanation with the tutor or another source."}</article>
						{card.misconception && <p>Revisit · {card.misconception}</p>}
						<textarea maxLength={5000} aria-label="Correction" placeholder="What confused you, or how did you correct it?" value={correction} onChange={e => explain(e.target.value)}/>
						<footer>{["again","guided","independent"].map(r => <button key={r} onClick={() => save("review",r)}>{r === "again" ? "Missed" : r === "guided" ? "With help" : "Independent"}</button>)}</footer>
					</>}
				</>}
				{tab === "Project" && <>
					{card.project.map((entry,i) => <article key={i}><strong>{stages[i]?.[0]}</strong><p>{entry}</p></article>)}
					{stage ? <><h3>{card.project.length+1} / 4 · {stage[0]}</h3><label>{stage[1]}<textarea rows={6} value={project.text} maxLength={5000} onChange={e => project.edit(e.target.value)}/></label>
					<small role="status">{project.status}</small>
					<button className="primary" data-save-step disabled={!project.text.trim()} onClick={() => save("project")}>Save step</button></> : "Project complete"}
				</>}
				{tab === "History" && <>{!card.history.length && "No attempts yet."}{[...card.history].reverse().map(h => <article key={h.at}><small>{new Date(h.at).toLocaleString()} · {h.rating}</small><p>{h.answer}</p>{h.correction}{h.lessonId && <a className="underline" href={"/chat/" + h.lessonId}>Open lesson</a>}</article>)}</>}
				<hr/><button onClick={() => {
					if (storeStudyLessonDraft({ card: card.id, text: studyPrompt(card) })) location.assign("/chat/new#study");
					else warn("Browser storage is required to open a draft lesson.");
				}}>Draft AI lesson <ArrowRight size={16}/></button>
				<small>Review the notes and project details before sending to your model.</small>
			</>}
			</section>
		</fieldset>
	</main>;
}
