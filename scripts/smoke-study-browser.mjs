import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

/** Actual Study UI on the smoke server's disposable loopback data directory.
 * Requires an installed Chromium-compatible browser. Never sends a model prompt. */
export async function verifyStudyBrowser(url, { executablePath, launchArgs = [], timeoutMs = 30000 }) {
	const origin = new URL(url);
	assert.ok(["http:", "https:"].includes(origin.protocol) && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
	assert.equal(origin.pathname + origin.search + origin.hash, "/");
	const browser = await puppeteer.launch({
		executablePath, headless: true,
		args: ["--disable-background-networking", "--disable-sync", "--no-first-run", "--no-default-browser-check", ...launchArgs],
	});
	const topic = "Study browser draft fixture";
	const project = "Project answer that survives a reload";
	const edit = " USER-ADDED-DRAFT-EDIT";
	try {
		const page = await browser.newPage();
		page.setDefaultTimeout(timeoutMs);
		page.setDefaultNavigationTimeout(timeoutMs);
		await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
		const errors = [];
		page.on("pageerror", e => errors.push(e.message));
		const click = async (label, scope = ".lm") => {
			const handle = await page.waitForFunction((label, scope) =>
				[...document.querySelectorAll(scope + " button")].find(b => b.textContent.trim() === label && !b.matches(":disabled")),
			{}, label, scope);
			try { await handle.asElement().click(); } finally { await handle.dispose(); }
		};
		const selectCard = async () => {
			const handle = await page.waitForFunction(topic =>
				[...document.querySelectorAll(".lm aside button")].find(b => b.querySelector("strong")?.textContent === topic && !b.matches(":disabled")),
			{}, topic);
			try { await handle.asElement().click(); } finally { await handle.dispose(); }
		};

		const response = await page.goto(origin.origin + "/study", { waitUntil: "domcontentloaded" });
		assert.equal(response.status(), 200);
		await page.locator('aside button[aria-label="Close sidebar"]').click();
		await page.waitForSelector('aside[aria-hidden="true"]');
		await page.locator('.lm button[aria-label="Open sidebar"]').click();
		await page.waitForSelector('aside[aria-hidden="false"]');
		await click("Add material");
		await page.locator('.lm input[aria-label="Source"]').fill("Browser smoke fixture");
		await page.locator('.lm textarea[aria-label="Notes"]').fill("# " + topic + "\nReference text");
		await click("Create cards");
		await page.waitForFunction(topic => document.querySelector(".lm h2")?.textContent === topic, {}, topic);
		await click("Project");
		await page.locator(".lm textarea").fill(project);
		await page.waitForFunction(() => document.body.textContent.includes("Draft saved on this browser"));
		await page.reload({ waitUntil: "domcontentloaded" });
		await selectCard();
		await click("Project");
		await page.waitForFunction(project => document.querySelector(".lm textarea")?.value === project, {}, project);
		await click("Save step");
		await page.waitForFunction(() => document.body.textContent.includes("2 / 4 · Plan"));
		await click("Draft AI lesson");
		await page.waitForFunction(() => location.hash === "#study");
		const composer = '[data-testid="composer"] [contenteditable="true"]';
		await page.waitForSelector(composer);
		await page.waitForFunction((composer, topic) => document.querySelector(composer)?.textContent.includes(topic), {}, composer, topic);
		await page.focus(composer);
		await page.keyboard.press("End");
		await page.keyboard.type(edit);
		await page.waitForFunction((composer, edit) => document.querySelector(composer)?.textContent.includes(edit), {}, composer, edit);
		await page.reload({ waitUntil: "domcontentloaded" });
		await page.waitForFunction((composer, edit) => document.querySelector(composer)?.textContent.includes(edit), {}, composer, edit);
		assert.deepEqual(errors, [], "Study and tutor draft should have no uncaught browser errors");
		console.log("[smoke-study-browser] Sidebar, import, project and tutor draft recovery passed");
	} finally { await browser.close(); }
}
