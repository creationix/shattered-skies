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
		await keys("tour", "up", "left", "left", "tour"); // Two players
		await keys("down", "right", "right", "down", "left", "tour"); // Five rounds
		await shot("lobby-share");
		await keys("map"); // Start from anywhere
		const first = await saved();
		assert.equal(first.g.roundLimit, 5);
		assert.equal(first.g.players, 2);
		assert.equal(first.journal.turns.length, 0);
		await keys("down", "tour", "back");
		assert.equal((await saved()).journal.turns.length, 0);
		await keys("tour", "tour");
		const midway = await saved();
		assert.equal(midway.journal.turns[0].actions[0].type, "recruit");
		await page.reload();
		await page.waitForSelector("[data-action=continue]");
		await keys("tour");
		assert.deepEqual((await saved()).journal, midway.journal);
		assert.equal(requests.length, 0);
		if (process.env.OFFLINE) await page.context().setOffline(true);
		await keys("back", "down", "tour", "right", "tour", "tour");
		await page.waitForSelector(".rating", { timeout: 50000 });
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
		assert.equal(log.turns.length, 10);
		assert.equal(log.turns[0].actions[1].type, "roster");
		assert.ok(log.turns.slice(1).every((t) => t.cpu));
		assert.equal(log.turns.filter((t) => t.wild).length, 4);
		assert.ok(log.finish.winners.length);
		assert.equal(finished.rating, undefined);
		if (!process.env.OFFLINE) {
			await waitForReceipt();
			assert.equal(requests.length, 1);
			assert.deepEqual(requests[0].game, log);
			assert.equal(requests[0].rating, null);
		}
		// The original victory action still works without answering.
		await keys("tour");
		await page.waitForSelector("body.flying");
		await keys("back", "up", "right");
		await shot("rate-focus");
		await keys("tour");
		assert.equal((await saved()).rating, "mixed");
		await page.reload();
		await page.waitForSelector("[data-action=continue]");
		await keys("tour");
		assert.match(await page.locator("#order").innerText(), /Thanks/);
		if (process.env.OFFLINE) {
			assert.equal(requests.length, 0);
			await page.context().setOffline(false);
		}
		await waitForReceipt();
		assert.equal(requests.at(-1).rating, "mixed");
		assert.deepEqual(requests.at(-1).game, log);
		assert.deepEqual(errors, []);
		console.log(
			"Saved match, CPU takeover, weather, completion, optional feedback and reload passed",
		);
	} finally {
		await browser.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
