const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({
			viewport: { width: 1080, height: 810 },
			isMobile: true,
			hasTouch: true,
		});
		const errors = [];
		page.on("pageerror", (e) => {
			console.log(e.message);
			errors.push(e.message);
		});
		const url =
			process.env.PLAY_URL ||
			pathToFileURL(__dirname + "/../site/play/index.html").href;
		const cdp = await page.context().newCDPSession(page);
		const at = (x, y, id = 1) => ({ x, y, id });
		const state = () => page.evaluate(() => inspectMatch());
		const frames = async () =>
			page.evaluate(
				() =>
					new Promise((resolve) =>
						requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
					),
			);
		const touch = async (type, ...touchPoints) => {
			await cdp.send("Input.dispatchTouchEvent", {
				type: "touch" + type,
				touchPoints,
			});
			await frames();
		};
		const tap = async (...keys) => {
			for (const k of keys)
				await page
					.locator('#touch [data-action="' + k + '"]')
					.tap({ timeout: 3000 });
		};
		const sticks = () => page.locator(".stick:visible").count();
		const snap = async (name) => {
			if (process.env.SHOTS)
				await page.screenshot({
					path: process.env.SHOTS + "/" + name + ".png",
				});
		};
		const center = (sel) =>
			page
				.locator(sel)
				.first()
				.evaluate((el) => {
					const b = el.getBoundingClientRect();
					return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
				});
		const gesture = async (a, b, c, d) => {
			await touch("Start", a, b);
			assert.equal(await sticks(), 0);
			await touch("Move", c, d);
			await touch("End", d);
			await touch("Move", at(c.x + 55, c.y + 30));
			assert.equal(await sticks(), 0);
			await touch("End");
			assert.equal(await page.evaluate(() => window.visualViewport.scale), 1);
		};
		await page.goto(url + "?test");
		await page.waitForFunction(() => !!window.inspectMatch);
		await page.waitForSelector("#touch", { timeout: 4000 });
		await page.waitForTimeout(550);
		const home = await state();
		const a = await center(".source"),
			b = await center(".dest"),
			y = await center('[data-action="map"]');
		const d = Math.hypot(b.x - a.x, b.y - a.y);
		const start = at(230, 370),
			aim = at(230 + (60 * (b.x - a.x)) / d, 370 + (60 * (b.y - a.y)) / d);
		await touch("Start", start);
		assert.equal(await sticks(), 1);
		await touch("Move", aim);
		await page.waitForTimeout(650);
		assert.match(await page.locator("#keys").innerText(), /Y +Inspect/);
		await touch("Start", aim, at(y.x, y.y, 2));
		await touch("End", at(y.x, y.y, 2));
		await touch("End");
		assert.equal((await state()).mode, "inspect");
		await tap("back");
		assert.equal((await state()).mode, "select");
		console.log("Touch aim plus second-thumb Y passed");
		await touch("Start", at(200, 490), at(850, 407, 2));
		await touch("Move", at(244, 466), at(890, 372, 2));
		assert.equal(await sticks(), 2);
		await page.waitForTimeout(300);
		await snap("two-sticks");
		await touch("End");
		assert.equal(await sticks(), 0);
		const orbit = (await state()).camera;
		assert.ok(orbit.yaw > 0 && orbit.tilt > 0);
		await page.waitForTimeout(650);
		const before = await center(".source");
		const left = at(380, 390),
			right = at(580, 390, 2);
		await gesture(left, right, at(380, 430), at(680, 430, 2));
		await page.waitForTimeout(680);
		const after = await center(".source");
		const camera = (await state()).camera;
		console.log({ before, after, camera });
		assert.ok(Math.abs(camera.zoom - 2 / 3) < 0.01);
		assert.ok(Math.abs((before.x - 480) * 1.5 + 530 - after.x) < 4);
		assert.ok(Math.abs((before.y - 390) * 1.5 + 430 - after.y) < 4);
		assert.equal(camera.yaw, orbit.yaw);
		assert.equal(camera.tilt, orbit.tilt);
		assert.deepEqual(home.g, (await state()).g);
		await snap("touch-zoom");
		await page.touchscreen.tap(575, 300);
		await page.touchscreen.tap(575, 300);
		assert.equal((await state()).camera.zoom, 1);
		await tap("map");
		assert.ok((await state()).wide);
		await gesture(at(295, 220), at(385, 220, 2), at(230, 250), at(435, 250, 2));
		assert.ok((await state()).camera.zoom < 0.5);
		await tap("back", "seed", "tour");
		const plot = (await state()).placement;
		await gesture(left, right, at(435, 350), at(635, 350, 2));
		assert.deepEqual((await state()).placement, plot);
		assert.ok(Math.abs((await state()).camera.shiftX) > 0.2);
		await tap("back", "back");
		await touch("Start", start);
		await touch("Move", at(320, 370));
		await touch("Cancel");
		assert.equal(await sticks(), 0);
		await tap("back");
		assert.equal((await state()).mode, "menu");
		await touch("Start", start);
		assert.equal(await sticks(), 0);
		await touch("End");
		await tap("back");
		assert.equal((await state()).g.orders, 2);
		// Verify actual terrain picking away from every label, then a direct
		// label tap. Inspection must not skip the normal review step.
		const settle = () => page.waitForTimeout(800);
		const marker = async (sel) =>
			+(await page.locator(sel).first().getAttribute("data-id"));
		const tapMarker = async (sel) => {
			const p = await center(sel);
			await page.touchscreen.tap(p.x, p.y);
		};
		await settle();
		// A neutral neighbor across the capital's first bridge.
		const neighbor = await page.evaluate(() => {
			const { g, id } = inspectMatch();
			const e = g.edges.find(
				(e) => e.kind === "bridge" && (e.a === id || e.b === id),
			);
			return e.a === id ? e.b : e.a;
		});
		const spot = await center(`.token[data-id="${neighbor}"]`);
		spot.y += 42;
		assert.equal(
			await page.evaluate(
				({ x, y }) =>
					[...document.querySelectorAll(".token")].some((el) => {
						const r = el.getBoundingClientRect();
						return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
					}),
				spot,
			),
			false,
		);
		await snap("tap-ground");
		await page.touchscreen.tap(spot.x, spot.y);
		assert.equal((await state()).mode, "inspect");
		assert.equal(await marker(".dest"), neighbor);
		await tap("tour");
		assert.equal((await state()).mode, "review");
		await tap("back");
		await settle();
		await tapMarker(".dest");
		assert.equal((await state()).mode, "inspect");
		assert.equal(await marker(".dest"), neighbor);
		await tap("back");
		assert.deepEqual((await state()).g, home.g);
		// Give the player a second island without changing the turn.
		await page.evaluate((id) => {
			const { g } = inspectMatch();
			g.nodes[id].owner = g.player;
		}, neighbor);
		const holdings = (await state()).g;
		await tap("map");
		await settle();
		await tapMarker('.token.muted[data-id="6"]');
		assert.equal((await state()).mode, "inspect");
		await tap("tour");
		assert.equal((await state()).mode, "inspect");
		await tap("back");
		assert.ok((await state()).wide);
		await settle();
		const other = await marker(".token.candidate");
		await tapMarker(".token.candidate");
		assert.equal((await state()).wide, false);
		assert.equal((await state()).id, other);
		assert.deepEqual((await state()).g, holdings);
		await settle();
		await tapMarker('.token[data-id="' + home.id + '"]');
		assert.equal((await state()).id, home.id);
		assert.deepEqual((await state()).g, holdings);
		console.log(
			"Terrain, label, scouting, route review and owned island selection passed",
		);

		// In a fallen turn, selecting a target should not cast weather.
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.round = 4;
			for (const n of g.nodes) if (n.owner === 1) n.owner = 0;
		});
		await tap("up", "tour", "tour");
		assert.equal((await state()).mode, "pass");
		await page.touchscreen.tap(540, 340);
		assert.equal((await state()).mode, "pass");
		await tap("tour", "tour");
		assert.equal((await state()).weatherStage, "target");
		await settle();
		const storm = await state();
		const chosen = await marker(".token.candidate");
		await tapMarker(".token.candidate");
		const reviewed = await state();
		assert.equal(reviewed.weatherStage, "review");
		assert.equal(reviewed.weather.id, chosen);
		assert.equal(reviewed.weather.kind, storm.weather.kind);
		assert.deepEqual(reviewed.g, storm.g);
		await touch("Start", at(780, 344));
		await touch("Move", at(860, 344));
		await touch("End");
		assert.ok((await state()).camera.yaw > 0);
		assert.deepEqual((await state()).g, reviewed.g);
		await tap("back");
		assert.equal((await state()).weatherStage, "target");
		console.log("Handoff lock and weather target review passed");
		assert.deepEqual(errors, []);
		console.log(
			"Simultaneous sticks, rotated pinch, anchored pan, map, construction, release, cancel and menus passed",
		);
	} finally {
		await browser.close();
	}
})();
