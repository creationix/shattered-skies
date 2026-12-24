const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const list = require("./choose.cjs");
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
			console.log(e.stack);
		});
		page.on("console", (m) => {
			if (m.type() === "error") {
				errors.push(m.text());
				console.log(m.text().slice(0, 500));
			}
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
		const snap = async (name, t = 500) => {
			if (process.env.SHOTS) {
				await page.waitForTimeout(t);
				await page.screenshot({
					path: process.env.SHOTS + "/" + name + ".png",
				});
			}
		};
		const pick = (name) => list.choose(page, name, true);
		const attack = async () => {
			await list.seek(page, "Attack", true);
			await pick("Attack");
		};
		const legacy = await (async () => {
			await open();
			return state();
		})();
		// Force both kinds of upset, keeping the CPU's dice and story counter.
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.orders = 1;
			g.chance = true;
			g.rollState = 1816; // 99.98% roll defeats even the new 7-to-1 opening.
			g.captains = ["raider", null, null, null];
			g.ore[0] = 0;
			tvAction("left", true); // Any redraw hands the turn to the captain.
			tvAction("tour", true);
		});
		await page.waitForFunction(() => inspectMatch().g.player === 1);
		assert.equal((await state()).g.upsets, 1);
		assert.equal(await page.locator("#battle.story").count(), 0);
		assert.equal((await state()).mode, "pass");
		await snap("fast-upset", 100);
		// Track the incoming island's projected position before and after A.
		const centered = async () => {
			await page.waitForFunction(() => {
				// The label stands beside its island, so read where it is anchored.
				const n = document.querySelector("#labels .source, #labels .dest");
				return n && Math.abs(parseInt(n.style.transform.slice(10)) - innerWidth / 2) <= 2;
			});
			const source = page.locator("#labels .source, #labels .dest");
			const id = Number(await source.getAttribute("data-id"));
			const { g } = await page.evaluate(
				() =>
					window.inspectMatch?.() ??
					JSON.parse(localStorage.getItem("cascades-match-v1")),
			);
			assert.equal(g.nodes[id].owner, g.player);
			return id;
		};
		const opening = await centered();
		assert.equal((await state()).mode, "pass");
		assert.ok(await page.locator("#list").isHidden());
		await pad("tour");
		assert.equal(await centered(), opening);
		assert.equal((await state()).mode, "select");
		await open();
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.orders = 1;
			g.chance = true;
			g.rollState = 0;
		});
		await list.aim(page, 1); // Two defenders make a lone attacker an underdog.
		await pad("tour");
		await pick("Attack");
		await pad("left", "left", "left", "left", "left", "left", "tour");
		await page.waitForSelector("#battle.story");
		assert.equal((await state()).mode, "result");
		await snap("last-upset");
		await pad("tour");
		assert.equal((await state()).mode, "result");
		assert.equal((await state()).g.player, 0);
		await pad("tour");
		assert.equal((await state()).mode, "pass");
		console.log("Fast-forward banner and normal last-order upset passed");
		await open();
		// Set up a human's final attack with a CPU next. No timer should
		// move the board, credit income or schedule the captain before Continue.
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.captains = [null, "adaptive", null, null];
			g.orders = 1;
			g.round = 4;
		});
		await attack();
		await pad("tour");
		await page.waitForFunction(() => inspectMatch().mode === "result");
		await snap("last-battle", 1050);
		await pad("back", "right");
		const hold = await state();
		assert.equal(hold.mode, "result");
		assert.equal(hold.g.player, 0);
		assert.match(await page.locator("#order").innerText(), /Captured from/i);
		await pad("tour");
		assert.equal((await state()).mode, "cpu");
		await page.reload();
		await page.waitForFunction(() => window.inspectMatch != null);
		const choose = (...list) =>
			page.evaluate(
				(list) => list.forEach((id) => document.querySelector('[data-pick="' + id + '"]').click()),
				list,
			);
		await pad("back", "down", "down", "down", "tour");
		await choose("count:4", "seats:0", "color:4");
		await snap("palette");
		await choose("seats:1", "who:2");
		await snap("kingdoms");
		const bounds = await page.locator("#modal").boundingBox();
		assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 720);
		await choose("start:0");
		let s = await state();
		assert.equal(s.g.players, 6);
		assert.equal(s.g.palette[0], 4);
		assert.equal(s.g.roundLimit, 12);
		const oldSix = structuredClone(s);
		delete oldSix.g.roundLimit;
		for (const n of oldSix.g.nodes) if (n.owner === 10) n.owner = 6;
		assert.equal(s.g.captains[1], "raider");
		assert.equal(s.g.nodes.length, 51);
		await pad("map");
		await pick("Whole world");
		assert.ok((await state()).far);
		await snap("six");
		await pad("back", "down", "down", "down", "tour");
		await choose("count:8");
		await snap("ten-lobby");
		const large = await page.locator("#modal").boundingBox();
		assert.ok(
			large.y >= 0 && large.y + large.height <= 720,
			JSON.stringify(large),
		);
		assert.equal(await page.locator(".rounds .on").innerText(), "20");
		await page.locator(".rounds button", { hasText: "30" }).click();
		await snap("rounds");
		await choose("start:0");
		s = await state();
		assert.equal(s.g.roundLimit, 30);
		assert.match(await page.locator("#title").innerText(), /1 \/ 30/);
		assert.equal(s.g.players, 10);
		assert.equal(s.g.nodes.length, 84);
		assert.equal(s.g.captains[9], "adaptive");
		assert.equal(new Set(s.g.palette).size, 10);
		assert.equal(await page.locator("#scores span").count(), 10);
		// The choices stay beside the board, even with ten kingdoms on it.
		await pad("map");
		const rect = await page.locator("#list").boundingBox();
		assert.ok(rect.x > 1280 * 0.7 && rect.x + rect.width <= 1280 && rect.y >= 0 && rect.y + rect.height <= 720);
		await pad("back");
		await snap("ten-board");
		await pad("back", "down", "tour", "down", "left");
		await snap("ten-controls");
		assert.equal(await page.locator("[data-driver]").count(), 10);
		const controls = await page.locator("#modal").boundingBox();
		assert.ok(controls.y >= 0 && controls.y + controls.height <= 720);
		await pad("tour");
		assert.equal((await state()).g.computers[1], false);
		await pad("back", "down", "tour", "down", "right", "tour");
		assert.equal((await state()).g.computers[1], true);
		assert.equal((await state()).g.captains[1], "raider");
		await pad("map");
		await pick("Whole world");
		await snap("ten-map");
		await pad("map");
		await pick("Zoom in");
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.ore[0] = 10;
			g.crafts[0] = ["muster"]; // Muster opens extra actions. Merchants would pay less.
		});
		await pad("map");
		assert.match(await page.locator("#list").innerText(), /Extra action\s+Give 4 ore/);
		await snap("donate");
		await pad("back");
		assert.equal((await state()).g.ore[0], 10);
		await pad("map");
		await pick("Extra action");
		assert.equal((await state()).g.orders, 4);
		assert.match(await page.locator("#stock").innerText(), /6 ore · 4 actions/i);
		await snap("extra-confirmed");
		assert.equal((await state()).g.ore[1], 7);
		await pad("map");
		await pick("Extra action");
		assert.equal((await state()).g.orders, 5);
		assert.match(await page.locator("#stock").innerText(), /0 ore · 5 actions/i);
		console.log("Two purchases show 3 to 4 to 5 actions");
		assert.equal((await state()).g.ore[2], 9);
		assert.equal((await state()).g.ore[0], 0);
		await pad("map");
		assert.equal(await page.locator("#list .act:not(.off)", { hasText: "Extra action" }).count(), 0);
		await pad("back");
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.captains.fill(null);
			g.computers?.fill(false);
		});
		await pad("map");
		await pick("End turn");
		await pad("tour");
		for (const kind of ["squall", "quake", "updraft"]) {
			await page.evaluate(() => {
				const { g } = inspectMatch();
				g.round++;
				for (const n of g.nodes)
					if (n.owner === g.player) n.owner = (g.player + 1) % g.players;
				g.orders = 0;
			});
			if ((await state()).mode === "pass") await pad("tour");
			assert.equal((await state()).mode, "storm");
			for (let i = 0; i < 6 && (await state()).weather.kind !== kind; i++)
				await pad("down");
			assert.equal((await state()).weather.kind, kind);
			if (kind === "squall") {
				assert.equal(await page.locator("#labels .token").count(), 0);
				await snap("weather-menu");
			}
			await pad("tour", "rb", "lb");
			if (kind === "squall") await snap("weather-pick");
			await pad("tour", "back", "tour");
			assert.equal((await state()).weatherStage, "review");
			await page.waitForTimeout(550);
			await pad("tour");
			await snap(kind, kind === "squall" ? 700 : 900);
			await page.waitForFunction(() => inspectMatch().mode !== "casting");
			assert.equal((await state()).mode, "result");
			await pad("tour");
			assert.deepEqual(errors, []);
		}
		assert.ok((await state()).g.edges.some((e) => e.updraft));
		const saves = async (data) => {
			await page.evaluate((data) => {
				localStorage.setItem("cascades-guide-v1", "seen");
				localStorage.setItem("cascades-match-v1", JSON.stringify(data));
			}, data);
			await page.goto(pathToFileURL(__dirname + "/Kingdoms.html").href + "?tv");
			await page.reload();
			await page.waitForFunction(() => !!window.tvAction);
			await page.locator('nav [data-action="continue"]').click();
		};
		await saves({ version: 3, g: s.g, id: s.id, index: 0, mood: 0 });
		assert.equal(await page.locator("#scores span").count(), 10);
		assert.match(await page.locator("#stock").innerText(), /FORGE/i);
		const long = structuredClone(s);
		long.g.round = 11;
		await saves({ version: 3, g: long.g, id: long.id, index: 0, mood: 0 });
		assert.match(await page.locator("#title").innerText(), /11 \/ 30/);
		await snap("round-eleven");
		await pad("back", "up", "up", "tour", "down", "tour"); // Restart map
		assert.match(await page.locator("#title").innerText(), /\b1 \/ 30/);
		await saves({ version: 2, g: oldSix.g, id: oldSix.id, index: 0, mood: 0 });
		assert.equal(await page.locator("#scores span").count(), 6);
		const migrated = async () =>
			page.evaluate(() => {
				// Toggle combat to write the restored game in the current format.
				for (const k of ["back", "up", "up", "up", "tour", "tour"])
					tvAction(k, false);
				return JSON.parse(localStorage.getItem("cascades-match-v1"));
			});
		const six = await migrated();
		assert.equal(six.version, 3);
		assert.equal(six.g.roundLimit, 10);
		assert.equal(six.g.nodes.filter((n) => n.owner === 10).length, 45);
		assert.equal(six.g.nodes.filter((n) => n.owner === 4).length, 1);
		const recruit = structuredClone(legacy);
		recruit.g.orders = 1;
		recruit.g.round = 4;
		await saves({
			version: 3,
			g: recruit.g,
			id: recruit.id,
			index: 0,
			mood: 0,
		});
		await pad("tour");
		await pick("Recruit");
		const saved = () =>
			page.evaluate(() =>
				JSON.parse(localStorage.getItem("cascades-match-v1")),
			);
		const beforePass = await saved();
		assert.equal(beforePass.g.player, 0);
		assert.equal(beforePass.g.nodes[recruit.id].units, 11);
		assert.equal(beforePass.g.lastOrder.type, "recruit");
		const reload = async () => {
			await page.reload();
			await page.waitForFunction(() => !!window.tvAction);
			await page.locator('nav [data-action="continue"]').click();
		};
		await reload();
		assert.match(await page.locator("#order").innerText(), /8 → 11 troops/i);
		assert.match(await page.locator("#keys").innerText(), /A +End turn/i);
		await snap("last-recruit");
		await pad("tour");
		await reload();
		const handoff = await saved();
		assert.equal(handoff.g.player, 1);
		assert.equal(handoff.handoff.pad, true);
		assert.match(await page.locator("#keys").innerText(), /A +Start turn/i);
		await page.evaluate(() => {
			for (const k of [
				"seed",
				"map",
				"up",
				"down",
				"right",
				"left",
				"recenter",
				"lb",
				"rb",
				"capture",
				"build",
				"grip",
				"start",
				"enter",
			])
				tvAction(k, true);
			tvAxes([100, 100, 100, 100, 100, 100, 100, 100]);
			tvAction("tour", false);
			document.querySelector("#keys button").click();
		});
		await page.keyboard.press("Enter");
		await page.keyboard.press("Space");
		await snap("handoff");
		const incoming = await centered();
		assert.notEqual(incoming, recruit.id);
		assert.match(await page.locator("#order").innerText(), /Pass to P2/i);
		assert.deepEqual(await saved(), handoff);
		await pad("back", "down", "tour");
		await snap("player-controls");
		await pad("right", "back", "back");
		assert.deepEqual(await saved(), handoff);
		assert.match(await page.locator("#order").innerText(), /Pass to P2/i);
		await pad("menu", "down", "tour", "right", "tour", "back");
		assert.equal((await saved()).g.computers[1], true);
		await page.waitForTimeout(3000);
		assert.equal((await saved()).g.orders, handoff.g.orders);
		await pad("down", "tour", "left", "tour");
		const returned = await saved();
		assert.equal(returned.g.computers[1], false);
		assert.equal(returned.handoff.pad, true);
		const { computers, ...unchanged } = returned.g;
		assert.deepEqual(unchanged, handoff.g);
		await reload();
		assert.match(await page.locator("#order").innerText(), /Pass to P2/i);
		await pad("tour");
		assert.ok(await page.locator("#order").isVisible());
		assert.equal(await centered(), incoming);
		assert.equal((await saved()).handoff, undefined);
		console.log("Recruit result, reload and A-only handoff passed");
		const last = structuredClone(legacy);
		last.g.orders = 1;
		last.g.round = 4;
		for (const n of last.g.nodes) if (n.owner !== 0) n.units = 20;
		await saves({ version: 3, g: last.g, id: last.id, index: 0, mood: 0 });
		await attack();
		await pad("tour");
		await page.waitForFunction(() =>
			document
				.querySelector("#order")
				.innerText.toLowerCase()
				.includes("repelled"),
		);
		await page.reload();
		await page.waitForFunction(() => !!window.tvAction);
		await page.locator('nav [data-action="continue"]').click();
		assert.match(await page.locator("#order").innerText(), /Attack repelled/i);
		await snap("battle-reload");
		await pad("tour");
		assert.match(await page.locator("#order").innerText(), /Pass to P2/i);
		for (const n of legacy.g.nodes) if (n.owner === 10) n.owner = 4;
		await saves({ g: legacy.g, id: legacy.id, index: 0, mood: 0 });
		assert.equal(await page.locator("#scores span").count(), 4);
		assert.equal(
			(await migrated()).g.nodes.filter((n) => n.owner === 10).length,
			29,
		);
		assert.deepEqual(errors, []);
		console.log(
			"Ten seats, donations, old saves, captain editing, weather picker, cast effects and updraft passed",
		);
	} finally {
		await browser.close();
	}
})();
