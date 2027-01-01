"use client";

import { useEffect, useState } from "react";
import { BookOpen, GraduationCap, Plus, ArrowRight } from "lucide-react";
import { stages, studyPrompt, type StudyCard } from "@/src/core";
import "./study.css";

const example = "# Opportunity cost\nThe value of the best alternative you give up when choosing an option.\n\n# Sunk cost\nA cost already incurred that cannot be recovered. It should not affect a forward-looking choice.";

export default function Study() {
	const [cards, setCards] = useState<StudyCard[]>([]);
	const [id, select] = useState("");
	const [now, tick] = useState(0);
	const [busy, lock] = useState(true);
	const [error, warn] = useState("");
	const [source, label] = useState("");
	const [notes, edit] = useState("");
	const [answer, write] = useState("");
	const [correction, explain] = useState("");
	const [shown, reveal] = useState(false);
	const [project, plan] = useState("");
	const [tab, view] = useState("Recall");
	const queue = [...cards].sort((a,b) => a.due-b.due);
	const due = queue.filter(c => c.due <= now);
	const card = cards.find(c => c.id === id);
	const stage = card && stages[card.project.length];

	function open(next = "") {
		select(next); write(""); explain(""); plan(""); reveal(false); view("Recall"); warn("");
	}
	useEffect(() => {
		const timer = setInterval(() => tick(Date.now()), 15000);
		tick(Date.now());
		fetch("/api/study").then(r => {
			if (!r.ok) throw Error();
			return r.json();
		}).then((data: StudyCard[]) => {
			setCards(data);
			select([...data].sort((a,b) => a.due-b.due)[0]?.id ?? "");
		}).catch(() => warn("Could not load study records. Reload to try again.")).finally(() => lock(false));
		return () => clearInterval(timer);
	}, []);

	async function save(type: string, rating?: string) {
		lock(true); warn("");
		try {
			const res = await fetch("/api/study", { method:"POST", headers:{"Content-Type":"application/json"},
				body: JSON.stringify(type === "import" ? { type, source, text: notes } :
					{ type, id, revision: card && card.history.length + card.project.length,
						answer: type === "project" ? project : answer, correction, rating }) });
			const result = await res.json();
			if (!res.ok) return warn(result.error);
			setCards(result.cards); tick(Date.now());
			if (type === "import") { open(result.cards[cards.length].id); edit(""); label(""); }
			if (type === "project") plan("");
			if (type === "review") open(due.find(c => c.id !== id)?.id ?? id);
		} catch { warn("Save could not be confirmed. Reload to check your records."); }
		finally { lock(false); }
	}

	return <main className="lm">
		<header><GraduationCap size={26}/> LearnMaster <span>Study</span></header>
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
			{!card ? <>
				<BookOpen/><h2>Turn notes into questions</h2>
				<p>Use a Markdown heading for each concept. The text below it becomes your answer key. A topic alone works too.</p>
				<input aria-label="Source" placeholder="Book, chapter or source" maxLength={250} value={source} onChange={e => label(e.target.value)}/>
				<textarea aria-label="Notes" rows={8} placeholder={example} value={notes} maxLength={100000} onChange={e => edit(e.target.value)}/>
				<input aria-label="Load text file" type="file" accept=".md,.txt" onChange={async e => {
					const file = e.target.files?.[0];
					if (!file) return;
					if (file.size > 100000) return warn("Choose a file up to 100 KB.");
					const text = await file.text();
					label(file.name); edit(text); warn("");
				}}/>
				<footer><button className="primary" disabled={!source.trim() || !notes.trim()} onClick={() => save("import")}>Create cards <ArrowRight size={16}/></button>
				<button onClick={() => { label("Economics"); edit(example); }}>Try sample notes</button></footer>
			</> : <>
				<small>{card.source} · Self-rated level {card.level}/5</small>
				<h2>{card.topic}</h2>
				<nav>{["Recall","Project","History"].map(t => <button key={t} aria-pressed={tab === t} onClick={() => view(t)}>{t}</button>)}</nav>
				{tab === "Recall" && <>
					<p>{card.due > now ? "Early practice · Next review " + new Date(card.due).toLocaleString() : "Ready for review"}</p>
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
					{stage ? <><h3>{card.project.length+1} / 4 · {stage[0]}</h3><label>{stage[1]}<textarea value={project} maxLength={5000} onChange={e => plan(e.target.value)}/></label>
					<button className="primary" disabled={!project.trim()} onClick={() => save("project")}>Save step</button></> : "Project complete"}
				</>}
				{tab === "History" && <>{!card.history.length && "No attempts yet."}{[...card.history].reverse().map(h => <article key={h.at}><small>{new Date(h.at).toLocaleString()} · {h.rating}</small><p>{h.answer}</p>{h.correction}</article>)}</>}
				<hr/><button onClick={() => {
					sessionStorage.setItem("learnmaster-draft", studyPrompt(card));
					location.assign("/chat/new#study");
				}}>Draft AI lesson <ArrowRight size={16}/></button>
				<small>Review the notes and project details before sending to your model.</small>
			</>}
			</section>
		</fieldset>
	</main>;
}
