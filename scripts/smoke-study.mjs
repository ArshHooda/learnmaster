import assert from "node:assert/strict";

/** A real packaged server round trip, with the smoke server's throwaway
 * data directory. No model, API keys or existing user records needed. */
export async function verifyStudyServer(url) {
	const endpoint = url + "/api/study";
	const get = async () => {
		const response = await fetch(endpoint, { signal: AbortSignal.timeout(10000) });
		assert.equal(response.status, 200);
		assert.equal(response.headers.get("cache-control"), "no-store");
		return response.json();
	};
	const post = async (data, expected = 200) => {
		const response = await fetch(endpoint, {
			method: "POST", headers: { "Content-Type": "application/json" },
			body: JSON.stringify(data), signal: AbortSignal.timeout(10000),
		});
		assert.equal(response.status, expected);
		return response.json();
	};
	assert.deepEqual(await get(), []);
	const imported = await post({ type: "import", source: "Smoke fixture", text: "# Concept\nReference\n# Second\nExample", known: {} });
	assert.equal(imported.added, 2);
	const [card] = await get();
	assert.equal(card.id, imported.firstId);
	const reviewed = await post({ type: "review", id: card.id, revision: card.revision, answer: "Example", correction: "", rating: "independent" });
	assert.equal(reviewed.cards[0].level, 1);
	await post({ type: "project", id: card.id, revision: card.revision, answer: "Stale" }, 409);
	const updated = await post({ type: "import", source: "Smoke fixture", text: "# Concept\nUpdated reference",
		known: { [card.id]: reviewed.cards[0].revision } });
	assert.equal(updated.updated, 1);
	const saved = (await get())[0];
	assert.equal(saved.reference, "Updated reference");
	assert.equal(saved.history.length, 1);
	assert.equal(saved.level, 1);
	console.log("[smoke-study] Study import, review, stale-write rejection and persistence passed");
}
