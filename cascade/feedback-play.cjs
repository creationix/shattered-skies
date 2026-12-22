// The feedback form in a native shell, with the inbox stubbed: no note leaves the test.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const url = pathToFileURL(__dirname + "/Kingdoms.html").href + "?native";
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const open = async (query, script) => {
			const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
			page.setDefaultTimeout(60000);
			page.errors = [];
			page.notes = [];
			page.on("pageerror", (e) => page.errors.push(e.message));
			await page.route("https://shattered-skies.revision.site/**", (route) => {
				assert.equal(new URL(route.request().url()).pathname, "/_revision/feedback");
				page.notes.push(route.request().postDataJSON());
				return page.fail
					? route.fulfill({ status: 429, json: { error: "That's enough notes for now." } })
					: route.fulfill({ json: { id: "fb_test" } });
			});
			if (script) await page.addInitScript(script);
			await page.goto(url + query);
			await page.waitForSelector("#modal.front nav");
			await page.click("[data-action=settings]");
			return page;
		};
		const text = (page) => page.locator("#modal").innerText();

		// A shell that doesn't say where the game lives has no form.
		let page = await open("&tv");
		assert.equal(await page.locator("[data-action=feedback]").count(), 0);
		assert.equal(await page.locator("[data-action=share]").count(), 0);
		await page.close();

		// Android names its channel in the address. Remote keys work the form.
		page = await open("&tv&channel=test");
		const keys = (...list) => page.evaluate((l) => l.forEach((k) => tvAction(k)), list);
		await page.click("[data-action=feedback]");
		assert.match(await text(page), /Tim, who makes this game, reads every note/);
		await keys("down", "down", "tour");
		assert.match(await text(page), /Write a note or choose a rating/);
		assert.equal(page.notes.length, 0);
		await keys("up", "up", "right", "right", "right", "right");
		assert.match(await page.locator("[data-action=stars]").innerText(), /4 of 5/);
		await keys("down", "tour");
		await page.keyboard.type("Bridges are <hard> to see & tap");
		await page.keyboard.press("Escape");
		// A refusal says why and keeps the note.
		page.fail = true;
		await keys("tour");
		await page.waitForFunction(() => document.getElementById("modal").innerText.includes("enough notes"));
		assert.equal(await page.locator("#note").inputValue(), "Bridges are <hard> to see & tap");
		page.fail = false;
		await keys("tour");
		await page.waitForFunction(() => document.getElementById("modal").innerText.includes("Thanks: Tim will see it."));
		const sent = page.notes.at(-1);
		assert.match(sent.text, /^Bridges are <hard> to see & tap\n\n.*v\d/s);
		assert.equal(sent.rating, 4);
		assert.equal(sent.channel, "test");
		assert.equal(await page.locator("#note").inputValue(), "");
		await keys("tour"); // Back to Settings
		assert.equal(await page.locator("[data-action=feedback]").count(), 1);
		assert.deepEqual(page.errors, []);
		await page.close();

		// Apple's shells set globals before the page runs. One that names no channel is a store's.
		page = await open("", "globalThis.revisionOrigin = 'https://shattered-skies.revision.site'");
		await page.click("[data-action=feedback]");
		await page.click("[data-action=stars]");
		await page.click("[data-action=send]");
		await page.waitForFunction(() => document.getElementById("modal").innerText.includes("Thanks"));
		assert.equal(page.notes[0].text.split("\n")[0], "Rated 1 of 5");
		assert.equal(page.notes[0].channel, "store");
		assert.deepEqual(page.errors, []);
		console.log("Feedback form, refusal, channels and remote keys passed");
	} finally {
		await browser.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
