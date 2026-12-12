const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({
			viewport: { width: 1280, height: 720 },
		});
		const errors = [];
		page.on("pageerror", (e) => {
			errors.push(e.message);
			console.log(e.message);
		});
		const open = async () => {
			await page.goto(
				pathToFileURL(__dirname + "/Kingdoms.html").href + "?tv&test&pad",
			);
			await page.waitForFunction(() => window.inspectMatch != null);
		};
		const state = () => page.evaluate(() => inspectMatch());
		const pad = async (...keys) => {
			for (const k of keys) await page.evaluate((k) => tvAction(k, true), k);
			assert.deepEqual(errors, []);
		};
		const snap = async (name) => {
			if (process.env.SHOTS)
				await page.screenshot({
					path: process.env.SHOTS + "/" + name + ".png",
				});
		};
		await open();
		await page.evaluate(() => {
			const { g, id } = inspectMatch();
			g.round = 4;
			g.nodes.find((n) => n.owner === 1).owner = 0;
			g.nodes[id].units = 6;
		});
		await pad("up", "up");
		console.log(await page.locator("#order").innerText());
		await pad("tour", "tour");
		assert.equal((await state()).mode, "offer");
		await snap("offer");
		await pad("back");
		assert.equal((await state()).g.orders, 2);
		await pad("up", "up", "tour", "tour", "tour");
		let s = await state();
		assert.equal(s.g.orders, 1);
		assert.ok(s.g.revived[1]);
		assert.equal(s.g.nodes[s.id].owner, 0);
		await pad("up", "tour", "tour");
		s = await state();
		assert.equal(s.g.player, 1);
		assert.equal(s.g.orders, 2);
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.nodes.filter((n) => n.owner === 1).forEach((n) => (n.owner = 0));
			g.orders = 0;
		});
		await pad("tour");
		assert.equal((await state()).mode, "storm");
		await pad("tour", "rb");
		const target = (await state()).weather;
		await page.evaluate(() => {
			tvAxes([90, 0]);
			tvAction("map", true);
			tvAxes([]);
		});
		assert.equal((await state()).weatherStage, "review");
		assert.deepEqual((await state()).weather, target);
		await snap("storm");
		await pad("tour");
		await page.waitForFunction(() => inspectMatch().mode === "result");
		assert.equal((await state()).g.player, 1);
		assert.equal((await state()).g.lastOrder.type, "weather");
		await pad("tour");
		assert.equal((await state()).mode, "pass");
		assert.equal((await state()).g.player, 2);
		await page.evaluate(() => {
			const { g, id } = inspectMatch();
			g.nodes[id].units = 1;
			g.ore[2] = 0;
		});
		await pad("tour");
		assert.equal((await state()).mode, "storm");
		await pad("tour", "tour", "tour");
		await page.waitForFunction(() => inspectMatch().mode === "select");
		s = await state();
		assert.equal(s.mode, "select");
		assert.equal(s.g.nodes[s.id].units, 4);
		assert.equal(s.g.orders, 2);
		// A kingdom with no land gets the atlas, never the last player's base.
		await open();
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.round = 4;
			for (const n of g.nodes) if (n.owner === 1) n.owner = 0;
		});
		await pad("up", "tour", "tour");
		assert.equal((await state()).mode, "pass");
		assert.match(
			await page.locator("#order").innerText(),
			/Pass to P2.*Weather/i,
		);
		assert.equal(await page.locator("#labels .source").count(), 0);
		await page.waitForTimeout(750);
		await snap("fallen-handoff");
		await pad("tour");
		assert.equal((await state()).mode, "storm");
		assert.deepEqual(errors, []);
		console.log("Controller decline, revival, fallen and relief turns passed");
	} finally {
		await browser.close();
	}
})();
