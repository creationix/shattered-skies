// Run against a disposable Revision session. Never send synthetic games to main.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const url = new URL(process.env.PLAY_URL);
assert.ok(
	url.hostname.startsWith("shattered-skies---") || url.hostname === "localhost",
);
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
		const errors = [],
			requests = [];
		page.on("pageerror", (e) => {
			errors.push(e.message);
			console.log(e.message);
		});
		page.on("request", (r) => {
			if (r.url().endsWith("/sql/submit-match")) requests.push(r.postDataJSON());
		});
		page.on("response", (r) => {
			if (r.url().endsWith("/sql/submit-match"))
				console.log("Match receipt", r.status());
		});
		// Notes never leave the test: revision's inbox is Tim's real one.
		const notes = [],
			heard = [];
		await page.route("**/_revision/feedback", (route) => {
			notes.push(route.request().postDataJSON());
			return route.fulfill({ json: { id: "fb_test" } });
		});
		await page.route("**/_revision/feedback/replies", (route) => {
			if (route.request().method() === "POST") heard.push(route.request().postDataJSON());
			return route.fulfill({
				json: {
					replies: heard.length
						? []
						: [{ id: "r1", note: "fb_1", asked: "Too <b>hard", at: "", text: "Try the Valley crafts." }],
				},
			});
		});
		const saved = () =>
			page.evaluate(() => JSON.parse(localStorage["cascades-match-v1"]));
		const keys = (...list) =>
			page.evaluate((l) => l.forEach((k) => tvAction(k, true)), list);
		const waitForReceipt = () =>
			page.waitForFunction(
				() =>
					!Object.keys(localStorage).some((k) => k.startsWith("skies-pending-v1-")),
			);
		const shot = async (name) => {
			if (process.env.SHOTS)
				await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
		};
		await page.goto(url.href);
		await page.waitForSelector("nav [data-action=new]");
		await page.evaluate(() => appUpdate.offlineReady);
		// An answer from Tim waits in the title menu and is heard once opened.
		await page.click("[data-action=answers]");
		const answer = await page.locator("#modal").innerText();
		assert.match(answer, /You wrote: Too <b>hard/i);
		assert.match(answer, /Try the Valley crafts\./);
		assert.deepEqual(heard, [{ heard: ["r1"] }]);
		await keys("back");
		assert.equal(await page.locator("[data-action=answers]").count(), 0);
		// Sharing is on for the website until the player turns it off in Settings.
		await page.click("[data-action=settings]");
		assert.match(await page.locator("#modal").innerText(), /Share finished games with Tim/);
		assert.match(await page.locator("[data-action=share]").innerText(), /On/);
		await page.click("[data-action=share]");
		assert.match(await page.locator("[data-action=share]").innerText(), /Off/);
		assert.equal(await page.evaluate(() => localStorage["revision:sharing"]), "off");
		await page.click("[data-action=share]");
		assert.equal(await page.evaluate(() => localStorage["revision:sharing"]), "on");
		await keys("back", "back");
		// Two computer captains play five rounds while the page watches.
		const pick = (id) => page.click('button[data-pick="' + id + '"]');
		await page.click("[data-action=new]");
		await page.waitForSelector(".setup");
		assert.match(await page.locator(".setup").innerText(), /Finished games are shared with Tim/);
		await shot("lobby-share");
		await pick("count:0");
		await pick("seats:0");
		await pick("who:1");
		await pick("rounds:0");
		await pick("start:0");
		assert.equal(requests.length, 0);
		if (process.env.OFFLINE) await page.context().setOffline(true);
		await page.waitForSelector(".rating", { timeout: 300000 });
		await shot("rate");
		const finished = await saved();
		const log = finished.journal;
		console.log(
			"Finished",
			log.id,
			log.turns.length,
			"turns",
			JSON.stringify(log).length,
			"bytes",
			log.finish,
		);
		assert.equal(log.players, 2);
		assert.equal(log.finish.round, 5);
		assert.ok(log.turns.every((t) => t.cpu));
		assert.ok(log.finish.winners.length);
		assert.equal(finished.rating, undefined);
		if (!process.env.OFFLINE) {
			await waitForReceipt();
			assert.equal(requests.length, 1);
			assert.deepEqual(requests[0].game, log);
			assert.equal(requests[0].rating, null);
		}
		await keys("up", "right");
		await shot("rate-focus");
		// The row starts on 3. One tap sends a middling rating from the website.
		await keys("tour");
		assert.equal((await saved()).rating, 4);
		assert.equal(notes.length, 1);
		assert.match(notes[0].text, /^Rated 4 of 5\n\nWorld \d+ · Round 5 of 5 · 2 players · /);
		assert.equal(notes[0].rating, 4);
		assert.equal(notes[0].play, log.id);
		assert.equal(notes[0].channel, "web");
		await page.reload();
		await page.waitForSelector("[data-action=continue]");
		await keys("tour");
		assert.match(await page.locator("#order").innerText(), /Thanks/);
		if (process.env.OFFLINE) {
			assert.equal(requests.length, 0);
			await page.context().setOffline(false);
		}
		await waitForReceipt();
		assert.equal(requests.at(-1).rating, null);
		assert.deepEqual(requests.at(-1).game, log);
		assert.deepEqual(errors, []);
		console.log(
			"Answers, sharing switch, finished match, one-tap rating and reload passed",
		);
	} finally {
		await browser.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
