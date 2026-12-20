// Set up a match from the New match screen with each kind of input.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const url = pathToFileURL(__dirname + "/Kingdoms.html").href + "?native";
const views = {
	phone: { query: "&touch", width: 780, height: 360, touch: true },
	tablet: { query: "&touch", width: 1133, height: 744, touch: true },
	remote: { query: "&tv", width: 960, height: 540 },
	gamepad: { query: "&tv&pad", width: 1280, height: 720, pad: true },
	mouse: { query: "", width: 1280, height: 720 },
	portrait: { query: "&touch", width: 600, height: 960, touch: true },
};
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		for (const [name, { query, width, height, touch, pad }] of Object.entries(views)) {
			const page = await browser.newPage({
				viewport: { width, height },
				hasTouch: !!touch,
				isMobile: !!touch,
			});
			page.setDefaultTimeout(60000);
			const errors = [];
			page.on("pageerror", (e) => errors.push(e.message));
			await page.goto(url + query);
			await page.waitForSelector("#modal.front nav");
			const keys = (...list) =>
				page.evaluate(([list, pad]) => list.forEach((k) => tvAction(k, pad)), [list, !!pad]);
			const press = async (locator) => (touch ? locator.tap() : locator.click());
			const pick = (id) => press(page.locator('button[data-pick="' + id + '"]'));
			const text = (css) => page.locator(css).allInnerTexts();
			const saved = () =>
				page.evaluate(() => JSON.parse(localStorage.getItem("cascades-match-v1")));
			// Everything fits without scrolling, and no label is cut off.
			const fits = async (tall) => {
				const bad = await page.evaluate(() => {
					const modal = document.querySelector("#modal"),
						box = modal.getBoundingClientRect(),
						out = [];
					if (modal.scrollHeight > modal.clientHeight + 1) out.push("scrolls");
					if (box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth)
						out.push("off the screen");
					for (const b of modal.querySelectorAll("button")) {
						const r = b.getBoundingClientRect();
						if (!r.height || r.top < box.top || r.bottom > box.bottom || b.scrollWidth > b.clientWidth + 1)
							out.push(b.innerText);
					}
					return out;
				});
				assert.deepEqual(bad, [], name);
				if (!touch) return;
				const heights = await page
					.locator(".setup button")
					.evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height));
				assert.ok(Math.min(...heights) >= tall, name + " button " + Math.min(...heights));
			};
			const open = async () => {
				const entry = page.locator('#modal [data-action="new"]');
				await (touch ? entry.tap() : entry.click());
				await page.waitForSelector(".setup");
			};
			await open();
			await fits(30);
			assert.equal((await text(".color button")).length, 14);
			const map = await page.locator(".chart svg").innerHTML();
			if (touch || name === "mouse") {
				// P2 takes forest green, then P1's red. P1 gets the green back.
				await pick("seats:1");
				await pick("color:10");
				assert.match((await text(".card"))[1], /Pine/);
				await pick("color:0");
				assert.match((await text(".card"))[0], /Pine/);
				assert.match((await text(".card"))[1], /Ember/);
				await pick("who:0");
				assert.equal(await page.locator(".card.human").count(), 2);
				await pick("people:5");
				assert.match(await page.locator(".explain").innerText(), /Golems/);
				// Tapping a capital on the map picks its player.
				await press(page.locator('.chart [data-pick="seats:2"]'));
				assert.match(await page.locator(".setup").innerText(), /P3 color/);
				await pick("teams:1");
				await fits(30);
				await pick("world:0");
				assert.notEqual(await page.locator(".chart svg").innerHTML(), map);
				await pick("rounds:0");
				await pick("start:0");
			} else {
				const focus = () =>
					page.evaluate(() => document.querySelector(".setup .focus")?.dataset.pick);
				assert.equal(await focus(), "seats:0");
				await keys("rb", "tour");
				assert.match(await focus(), /^people:/);
				while ((await focus()) !== "people:5") await keys("right");
				await keys("tour", "down");
				assert.equal(await focus(), "color:1");
				await keys("down", "right", "right", "tour"); // Forest green
				assert.match((await text(".card"))[1], /Pine/);
				await keys("lb", "tour");
				assert.equal(await focus(), "color:0");
				await keys("down", "right", "right", "right", "tour"); // Swap with P2.
				assert.match((await text(".card"))[0], /Pine/);
				assert.match((await text(".card"))[1], /Ember/);
				await keys("rb", "down", "down");
				assert.match(await focus(), /^who:/);
				while ((await focus()) !== "who:0")
					await keys((await focus()) > "who:3" ? "up" : "left");
				await keys("tour");
				assert.equal(await page.locator(".card.human").count(), 2);
				await fits(0);
				// The shortcut starts the match from here.
				await keys(pad ? "map" : "capture");
			}
			const { g } = await saved();
			assert.deepEqual(g.palette, [10, 0, 2, 3], name);
			assert.deepEqual(g.crafts[1], ["ramparts", "tinkers"]);
			assert.deepEqual(g.captains, [null, null, "adaptive", "adaptive"]);
			assert.equal(g.roundLimit, touch || name === "mouse" ? 5 : 10);
			assert.equal(g.preset ?? null, touch || name === "mouse" ? "alliance" : null);
			// The next setup starts from this one, and ten players fit.
			await page.reload();
			await page.waitForSelector("#modal.front nav");
			await open();
			assert.equal(await page.locator(".card.human").count(), 2);
			assert.match((await text(".card"))[0], /Pine/);
			assert.match(await page.locator(".explain").innerText(), /replaces the current match/);
			await pick("count:8");
			await pick("seats:9");
			await pick("who:5");
			await fits(30);
			assert.equal(await page.locator(".chart .home").count(), 10);
			if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/lobby-" + name + ".png" });
			assert.deepEqual(errors, []);
			await page.close();
			console.log("New match on " + name + " passed");
		}
	} finally {
		await browser.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
