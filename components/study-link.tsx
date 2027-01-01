"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readStudyLessonCard } from "./study-lesson-draft";

// One tab owns the opening draft. Bind it only once a real chat ID exists.
export function StudyLink({ chatId }: { chatId: string }) {
	const [href, setHref] = useState("");
	useEffect(() => {
		const card = readStudyLessonCard(chatId);
		setHref(card ? "/study?" + new URLSearchParams({ card, lesson: chatId }) : "");
	}, [chatId]);
	return href ? <Link className="lh-no-drag shrink-0 rounded-full border px-2 py-1 text-xs hover:bg-accent"
		href={href}>Apply to Study card</Link> : null;
}
