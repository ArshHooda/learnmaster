import { useEffect, useRef, useState } from "react";

// Also keep failed writes through client-side navigation in this tab.
const pending = new Map<string, string>();

function flush(key: string) {
	if (!pending.has(key)) return true;
	const value = pending.get(key)!;
	try {
		if (value) localStorage.setItem(key, value);
		else localStorage.removeItem(key);
		pending.delete(key);
		return true;
	} catch { return false; }
}

export function useProjectDraft(key: string) {
	const [text, setText] = useState("");
	const [status, setStatus] = useState("");
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		if (!key) return;
		const onHide = () => flush(key);
		function guard(event: BeforeUnloadEvent) {
			if (!flush(key)) {
				event.preventDefault();
				event.returnValue = true;
			}
		}
		function navigate(event: MouseEvent) {
			if (!(event.target instanceof Element) || !event.target.closest("a,button")) return;
			if (event.target.closest("[data-save-step]")) return;
			if (!flush(key) && !confirm("Draft storage is unavailable. Leave with only a temporary copy in this tab?")) {
				event.preventDefault();
				event.stopPropagation();
			}
		}
		try {
			const draft = pending.get(key) ?? localStorage.getItem(key) ?? "";
			setText(draft);
			setStatus(draft ? "Draft restored" : "");
		} catch {
			setText(pending.get(key) ?? "");
			setStatus("Browser storage unavailable. Save the step before leaving.");
		}
		window.addEventListener("beforeunload", guard);
		window.addEventListener("pagehide", onHide);
		document.addEventListener("click", navigate, true);
		return () => {
			if (timer.current) clearTimeout(timer.current);
			flush(key);
			window.removeEventListener("beforeunload", guard);
			window.removeEventListener("pagehide", onHide);
			document.removeEventListener("click", navigate, true);
		};
	}, [key]);

	function edit(value: string) {
		setText(value);
		pending.set(key, value);
		setStatus("Saving draft…");
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => {
			setStatus(flush(key) ? (value ? "Draft saved on this browser" : "") : "Draft unsaved. Save the step before leaving.");
		}, 350);
	}

	function clear() {
		if (timer.current) clearTimeout(timer.current);
		pending.delete(key);
		try { localStorage.removeItem(key); } catch { /* Completed steps use a different key. */ }
		setText("");
		setStatus("");
	}
	return { text, status, edit, clear };
}
