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
		// Reload during wild weather. Both the event and income have happened,
		// and the next player still needs a fresh A press.
		const clean = (await state()).g;
		clean.player = clean.players - 1;
		const id = clean.nodes.find((n) => n.owner === clean.player).id;
		const saved = () =>
			page.evaluate(() =>
				JSON.parse(localStorage.getItem("cascades-match-v1")),
			);
		await page.evaluate(
			(data) => localStorage.setItem("cascades-match-v1", JSON.stringify(data)),
			{ version: 3, g: clean, id, index: 0, mood: 0 },
		);
		await page.goto(
			pathToFileURL(__dirname + "/Kingdoms.html").href + "?tv&pad",
		);
		await page.locator('nav [data-action="continue"]').click();
		await pad("up", "tour", "tour");
		assert.match(await page.locator("#order").innerText(), /wild weather/i);
		const after = await saved();
		assert.equal(after.g.round, 2);
		assert.ok(after.handoff);
		assert.equal(after.g.wildWeather, undefined);
		assert.ok(Number.isInteger(after.g.weatherState));
		await page.waitForTimeout(750);
		await snap("wild");
		await page.reload();
		await page.locator('nav [data-action="continue"]').click();
		assert.match(await page.locator("#order").innerText(), /pass to p1/i);
		await pad("tour");
		const resumed = await saved();
		assert.deepEqual(resumed.g, after.g);
		assert.equal(resumed.handoff, undefined);
		console.log("Wild weather applied once and preserved handoff on reload");
		await open();
		const pick = async (label) => {
			for (let i = 0; i < 12; i++) {
				if (
					(await page.locator("#orders .chosen").innerText()).toLowerCase() ===
					label
				)
					return;
				await pad("down");
			}
			throw Error("Missing order " + label);
		};
		await pick("break bridge");
		await pad("tour");
		await snap("bridge-review");
		await pad("tour");
		const broken = (await state()).g.edges.filter((e) => e.broken);
		assert.equal(broken.length, 1);
		// The capital's broken and intact bridges, and the island below its falls.
		const { g: board, id: top } = await state();
		const across = (e) => (e.a === top ? e.b : e.a);
		const spans = board.edges.filter(
			(e) => e.kind === "bridge" && (e.a === top || e.b === top),
		);
		const cut = across(spans.find((e) => e.broken)),
			span = across(spans.find((e) => !e.broken)),
			below = top + 1;
		await page.waitForTimeout(650);
		await snap("bridge-break");
		// Sweep across the broken bridge, an intact bridge, and the falls
		// without resetting the stick or manually changing tools.
		await pick("send troops");
		const aim = async (to, label) => {
			const selected = await page.evaluate(async (to) => {
				const center = (el) => {
					const r = el.getBoundingClientRect();
					return [r.x + r.width / 2, r.y + r.height / 2];
				};
				const [x, y] = center(document.querySelector(".source"));
				const [a, b] = center(
					document.querySelector('#labels [data-id="' + to + '"]'),
				);
				const scale = 95 / Math.hypot(a - x, b - y);
				tvAxes([(a - x) * scale, (b - y) * scale]);
				await new Promise(requestAnimationFrame);
				return [
					document.querySelector("#orders .chosen").innerText,
					Number(document.querySelector("#labels .dest").dataset.id),
				];
			}, to);
			assert.deepEqual(selected, [label, to]);
		};
		await aim(cut, "Build bridge");
		await aim(span, "Send troops");
		await aim(cut, "Build bridge");
		await aim(below, "Send troops");
		await aim(cut, "Build bridge");
		await page.evaluate(() => tvAxes([]));
		assert.equal((await state()).g.orders, 1);
		console.log("Aiming switches between repairs, open bridges and waterfalls");
		await pad("tour", "tour");
		const repaired = await state();
		assert.equal(repaired.g.edges.filter((e) => e.broken).length, 0);
		assert.equal(repaired.g.lastOrder.type, "repair");
		assert.equal(repaired.g.ore[0], 0);
		await open();
		await page.evaluate(() => {
			const { g, id } = inspectMatch();
			g.round = 4;
			g.nodes.find((n) => n.owner === 1).owner = 0;
			g.nodes[id].units = 6;
		});
		await pad("up", "up");
		console.log(await page.locator("#order").innerText());
		await pad("tour");
		assert.equal((await state()).mode, "review");
		await pad("back");
		assert.equal((await state()).g.orders, 2);
		await pad("tour", "tour");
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
		await pad("tour");
		const locked = (await state()).weather.kind;
		await pad("back");
		assert.equal((await state()).mode, "menu");
		await pad("back");
		assert.equal((await state()).weatherStage, "target");
		assert.equal((await state()).weather.kind, locked);
		await pad("rb");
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
		assert.equal(s.g.nodes[s.id].units, 5);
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
		console.log(
			"Locked weather, immediate revival, fallen and relief turns passed",
		);
	} finally {
		await browser.close();
	}
})();
