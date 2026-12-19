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
		const state = () =>
			page.evaluate(() => ({ ...inspectMatch(), view: undefined }));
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
		const press = (name) =>
			page
				.locator("#spots button:visible, #keys button:visible, #dock button:visible, #order button:visible, #modal button:visible")
				.filter({ hasText: name })
				.first()
				.tap({ timeout: 20000 });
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
		await page.goto(url + "?test");
		await page.waitForFunction(() => !!window.inspectMatch);
		// A slow renderer can still be gliding after any fixed wait.
		const settle = () =>
			page.evaluate(async () => {
				const { g, view } = inspectMatch();
				const spot = () => view.spot(g.nodes[0]).concat(view.spot(g.nodes[1]));
				let last = spot(),
					calm = 0;
				while (calm < 4) {
					await new Promise(requestAnimationFrame);
					const now = spot();
					calm = now.every((v, i) => Math.abs(v - last[i]) < 0.2) ? calm + 1 : 0;
					last = now;
				}
			});
		const near = (a, b, d = 4) =>
			assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < d, JSON.stringify([a, b]));
		const island = (id) => center('.token[data-id="' + id + '"]');
		const tapIsland = async (id) => {
			const p = await island(id);
			await page.touchscreen.tap(p.x, p.y);
		};
		const ground = (id) =>
			page.evaluate((id) => {
				const { g, view } = inspectMatch();
				const [x, y] = view.spot(g.nodes[id]);
				return { x, y };
			}, id);
		const buttons = () => page.locator("#keys").innerText();
		await settle();
		const home = await state();
		assert.deepEqual(home.picked, { island: home.id });
		assert.match(await buttons(), /Recruit 3[\s\S]*Build/);
		assert.equal(await page.locator("#touch, .stick").count(), 0);

		// One finger carries the ground with it.
		let spot = await island(home.id);
		await touch("Start", at(300, 400));
		await touch("Move", at(340, 430));
		await touch("Move", at(390, 460));
		await touch("End");
		await settle();
		near(await island(home.id), { x: spot.x + 90, y: spot.y + 60 }, 14);
		assert.deepEqual((await state()).picked, { island: home.id });

		// A tap moves the view only if the island or a neighbor is out of sight.
		const follows = async (id) => {
			const before = (await state()).camera.at;
			const seen = await page.evaluate((id) => {
				const { g, view } = inspectMatch();
				return view.inView(g.nodes[id]);
			}, id);
			await tapIsland(id);
			await settle();
			const { at } = (await state()).camera;
			const moved = Math.hypot(...at.map((v, i) => v - before[i])) > 0.01;
			assert.equal(moved, !seen, "island " + id);
			return moved;
		};
		await page.evaluate((id) => {
			const { g, view } = inspectMatch();
			view.lookAt(g.nodes[id], g.nodes[id]);
		}, home.id);
		await settle();
		assert.equal(await follows(home.id), false);
		await touch("Start", at(300, 400));
		await touch("Move", at(340, 400));
		await touch("Move", at(620, 400));
		await touch("End");
		await settle();
		assert.equal(await follows(home.id), true);
		near(await ground(home.id), { x: 540, y: 405 }, 6);
		console.log("Tapping recenters only when something is out of view");

		// Two fingers pan, zoom and twist in a single movement. The island under
		// their midpoint stays there.
		await tapIsland(home.id);
		await settle();
		spot = await ground(home.id);
		const around = (x, y, r, a) => [
			at(x - r * Math.cos(a), y - r * Math.sin(a)),
			at(x + r * Math.cos(a), y + r * Math.sin(a), 2),
		];
		const old = (await state()).camera;
		await touch("Start", ...around(spot.x, spot.y, 80, 0));
		for (let i = 1; i <= 8; i++)
			await touch(
				"Move",
				...around(spot.x + i * 5, spot.y - i * 3, 80 + i * 5, i * 0.06),
			);
		await touch("End");
		const now = (await state()).camera;
		assert.ok(Math.abs(now.angle - old.angle - 0.48) < 0.01);
		// Zoom starts only after a clear pinch, at the third step here.
		assert.ok(Math.abs(now.distance / old.distance - 190 / 240) < 0.01);
		near(await ground(home.id), { x: spot.x + 40, y: spot.y - 24 }, 6);
		// A slight change of span while panning is not a zoom.
		await touch("Start", at(380, 390), at(580, 390, 2));
		await touch("Move", at(370, 400), at(590, 400, 2));
		await touch("Move", at(385, 410), at(580, 410, 2));
		await touch("End");
		assert.ok(Math.abs((await state()).camera.distance - now.distance) < 1e-6);
		// The finger that stays down after a pinch must not drag the view.
		await touch("Start", at(380, 390), at(580, 390, 2));
		await touch("End", at(580, 390, 2));
		const held = (await state()).camera;
		await touch("Move", at(660, 450, 2));
		await touch("End");
		assert.deepEqual((await state()).camera, held);
		assert.equal(await page.evaluate(() => visualViewport.scale), 1);
		assert.deepEqual((await state()).g, home.g);
		await snap("touch-gesture");
		console.log("Anchored pan, pinch and twist at once passed");

		// Any island can be selected from the world view, and it centers.
		await press("Whole world");
		await settle();
		assert.match(await page.locator("#dock").innerText(), /Zoom in/);
		await tapIsland(6);
		assert.deepEqual((await state()).picked, { island: 6 });
		assert.equal((await state()).id, home.id);
		await press("Zoom in");
		await settle();
		near(await ground(6), { x: 540, y: 405 }, 6);

		// Bridges and waterfalls can be selected too. Sky lets go and stays put.
		await tapIsland(home.id);
		const links = await page.evaluate((id) => {
			const { g } = inspectMatch();
			const find = (kind) =>
				g.edges.findIndex(
					(e) => e.kind === kind && !e.broken && (e.a === id || kind === "falls"),
				);
			const bridge = g.edges.findIndex(
				(e) => e.kind === "bridge" && !e.broken && (e.a === id || e.b === id),
			);
			return { bridge, falls: find("falls") };
		}, home.id);
		for (const [kind, edge] of Object.entries(links)) {
			await page.evaluate((edge) => {
				const { g, view } = inspectMatch();
				const e = g.edges[edge];
				view.lookAt(g.nodes[e.a], g.nodes[e.b]);
			}, edge);
			await settle();
			const p = await page.evaluate((edge) => {
				const { g, view } = inspectMatch();
				const [a, b] = view.crossingSpan(g.edges[edge]);
				// Along the crossing, find a place clear of labels and panels.
				for (let f = 0.5; f < 0.95; f += 0.05)
					for (const t of [f, 1 - f]) {
						const x = a[0] + (b[0] - a[0]) * t,
							y = a[1] + (b[1] - a[1]) * t;
						const clear = [...document.querySelectorAll(".token")].every((el) => {
							const r = el.getBoundingClientRect();
							return (
								x < r.left - 12 || x > r.right + 12 || y < r.top - 12 || y > r.bottom + 12
							);
						});
						if (clear && document.elementFromPoint(x, y)?.tagName === "CANVAS")
							return { x, y };
					}
			}, edge);
			await page.touchscreen.tap(p.x, p.y);
			assert.deepEqual((await state()).picked, { edge }, kind);
			await snap("touch-" + kind);
			if (kind === "bridge") {
				assert.match(await buttons(), /Break/);
				assert.equal(await page.locator("#spots .act").count(), 1);
			}
		}
		await settle();
		const sky = await page.evaluate(() => {
			const { view } = inspectMatch();
			for (let y = 120; y < 560; y += 20)
				for (let x = 40; x < 1040; x += 20)
					if (
						[0, 12, -12].every((d) => !view.hitAt(x + d, y + d)) &&
						[...document.querySelectorAll(".token")].every((el) => {
							const r = el.getBoundingClientRect();
							return Math.hypot(
								Math.max(r.left - x, 0, x - r.right),
								Math.max(r.top - y, 0, y - r.bottom),
							) > 20;
						}) &&
						document.elementFromPoint(x, y)?.tagName === "CANVAS"
					)
						return { x, y };
		});
		const still = (await state()).camera;
		await page.touchscreen.tap(sky.x, sky.y);
		await settle();
		assert.equal((await state()).picked, null);
		assert.deepEqual((await state()).camera, still);
		console.log("Islands, bridge, waterfall and sky selection passed");

		// Hold two sides of one island and send both against it.
		const pincer = await page.evaluate(() => {
			const { g, id } = inspectMatch();
			const spans = (n) =>
				g.edges
					.filter(
						(e) =>
							e.kind === "bridge" && !e.broken && (e.a === n || e.b === n),
					)
					.map((e) => (e.a === n ? e.b : e.a));
			for (const to of spans(id))
				for (const other of spans(to))
					if (other !== id && g.nodes[to].owner !== g.player) {
						g.nodes[other].owner = g.player;
						g.nodes[other].units = 9;
						return { to, other, names: g.nodes.map((n) => n.name) };
					}
		});
		await press("Whole world");
		await settle();
		await tapIsland(pincer.to);
		// The attack belongs to the target, led by the strongest neighbor.
		const attack = page.locator('#spots [data-at="' + pincer.to + '"] .act');
		assert.equal(await page.locator("#spots .act").count(), 1);
		assert.match(await attack.innerText(), /^Attack/);
		await attack.tap({ timeout: 20000 });
		assert.equal((await state()).mode, "review");
		assert.equal((await state()).id, pincer.other);
		assert.equal((await state()).count, 8);
		await settle();
		assert.equal(await page.locator(".cancel").count(), 2);
		// Drag each counter along its rail. It stops at the ends.
		const slide = async (i, to) => {
			const box = await page.locator(".knob").nth(i).boundingBox();
			const knob = [box.x + box.width / 2, box.y + box.height / 2];
			// Pull well past the end, along the line between the islands.
			const way = await page.evaluate(
				([from, target]) => {
					const { g, view } = inspectMatch();
					const [a, b] = [from, target].map((n) => view.spot(g.nodes[n]));
					return [b[0] - a[0], b[1] - a[1]];
				},
				[i ? home.id : pincer.other, pincer.to],
			);
			const goal = knob.map((v, k) => v + way[k] * (to ? 1.5 : -1.5));
			await touch("Start", at(...knob));
			for (const f of [0.3, 0.7, 1])
				await touch("Move", at(...knob.map((v, k) => v + (goal[k] - v) * f)));
			await touch("End");
		};
		await slide(0, 0);
		// At least one soldier has to go.
		assert.equal((await state()).count, 1);
		await slide(1, 1);
		await slide(0, 0);
		assert.equal((await state()).count, 0);
		await slide(0, 1);
		assert.equal((await state()).count, 8);
		const force = await page.evaluate((i) => {
			const m = inspectMatch();
			return 8 + m.g.nodes[i].units - 1;
		}, home.id);
		assert.match(
			await page.locator("#order").innerText(),
			new RegExp(force + " troops against"),
		);
		await snap("touch-send");
		await page.locator(".cancel").first().tap({ timeout: 20000 });
		assert.equal((await state()).mode, "select");
		assert.deepEqual((await state()).picked, { island: pincer.to });
		console.log("Joint attack and troop counters passed");

		// A missing bridge is offered on the island across the gap.
		const gap = await page.evaluate((id) => {
			const { g } = inspectMatch();
			const e = g.edges.find(
				(e) => e.kind === "bridge" && !e.broken && (e.a === id || e.b === id),
			);
			e.broken = true;
			return { edge: g.edges.indexOf(e), far: e.a === id ? e.b : e.a };
		}, home.id);
		await tapIsland(home.id);
		const offer = page.locator('#spots [data-at="' + gap.far + '"]');
		assert.match(await offer.innerText(), /Build bridge\s+1 ore/);
		await snap("touch-build-bridge");
		await page.evaluate((i) => {
			inspectMatch().g.edges[i].broken = false;
		}, gap.edge);

		// Drag a building across the grid, turn it and leave it unbuilt.
		await tapIsland(home.id);
		await press("Build");
		await press("Watchtower");
		assert.equal((await state()).mode, "place");
		const plot = (await state()).placement;
		await settle();
		await touch("Start", at(300, 400));
		await touch("Move", at(330, 400));
		await touch("Move", at(420, 400));
		await touch("End");
		assert.ok((await state()).placement.x > plot.x);
		assert.equal((await state()).placement.z, plot.z);
		await press("Rotate");
		assert.equal((await state()).placement.turn, (plot.turn + 1) % 4);
		await page.touchscreen.tap(300, 400);
		assert.equal((await state()).placement.turn, (plot.turn + 2) % 4);
		await press("Plans");
		await press("Cancel");
		assert.equal((await state()).mode, "select");
		console.log("Building drag and rotation passed");

		// The title menu keeps the match.
		const before = (await state()).g;
		await press("Menu");
		await press("Title menu");
		await page.locator("#modal.front nav").waitFor();
		await snap("touch-title");
		await press("Continue");
		assert.equal((await state()).mode, "select");
		assert.deepEqual((await state()).g, before);
		console.log("Title menu and Continue passed");

		// In a fallen turn, selecting a target should not cast weather.
		await page.evaluate(() => {
			const { g } = inspectMatch();
			g.round = 4;
			for (const n of g.nodes) if (n.owner === 1) n.owner = 0;
		});
		await press("End turn");
		await press("End turn"); // Ending a turn still asks once.
		assert.equal((await state()).mode, "pass");
		await page.touchscreen.tap(540, 340);
		assert.equal((await state()).mode, "pass");
		await press("Start turn");
		await page.locator("[data-weather]").first().tap();
		assert.equal((await state()).weatherStage, "target");
		await settle();
		const storm = await state();
		const target = page.locator(".token.candidate").first();
		const chosen = +(await target.getAttribute("data-id"));
		await tapIsland(chosen);
		const reviewed = await state();
		assert.equal(reviewed.weatherStage, "review");
		assert.equal(reviewed.weather.id, chosen);
		assert.equal(reviewed.weather.kind, storm.weather.kind);
		assert.deepEqual(reviewed.g, storm.g);
		await press("Change target");
		assert.equal((await state()).weatherStage, "target");
		console.log("Handoff lock and weather target review passed");
		assert.deepEqual(errors, []);
	} finally {
		await browser.close();
	}
})();
