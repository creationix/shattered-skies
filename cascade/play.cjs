const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { choose, chosen, seek } = require("./choose.cjs");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
		const errors = [];
		p.on("pageerror", (e) => {
			errors.push(e.message);
			console.error(e);
		});
		p.on("console", (m) => console.log(m.text().slice(0, 400)));
		await p.goto("file://" + __dirname + "/Kingdoms.html?tv&test");
		await p.waitForSelector("#loading", { state: "hidden", timeout: 6000 });
		const snap = async (n) => {
			await p.waitForTimeout(550);
			await p.screenshot({ path: n + ".png" });
		};
		const press = async (...keys) => {
			for (const k of keys) await p.evaluate((k) => window.tvAction(k), k);
		};
		const pad = async (...keys) => {
			for (const k of keys)
				await p.evaluate((k) => window.tvAction(k, true), k);
		};
		await snap("play");
		await pad("seed", "right", "tour");
		const initial = await p.evaluate(() => inspectMatch().placement);
		await pad("lb");
		assert.equal(
			await p.evaluate(() => inspectMatch().placement.turn),
			(initial.turn + 3) % 4,
		);
		await pad("rb");
		assert.deepEqual(await p.evaluate(() => inspectMatch().placement), initial);
		await snap("pad-place");
		// Back undoes one step at a time: the plans, the island's list, the board.
		await pad("back");
		assert.equal(await p.evaluate(() => inspectMatch().mode), "catalog");
		await pad("back");
		assert.match(await chosen(p), /Build/);
		await pad("back");
		assert.equal(await p.locator("#list").isVisible(), false);
		await snap("pad-play");
		// Drive the same two-stick / trigger samples as the Android bridge.
		const axes = (...values) => p.evaluate((v) => window.tvAxes(v), values);
		const stateOf = () => p.evaluate(() => inspectMatch());
		const neutral = async () => {
			await axes();
			await p.waitForTimeout(90);
		};
		const rest = (await stateOf()).camera;
		const watch = async () => {
			const before = await stateOf();
			await axes(90, 0, 80, -35, 0, 80);
			await p.waitForFunction((d) => inspectMatch().camera.distance < d, before.camera.distance, { timeout: 1200 });
			await axes();
			const after = await stateOf();
			assert.notEqual(after.camera.angle, before.camera.angle);
			assert.equal(after.mode, before.mode);
			assert.deepEqual(after.g, before.g);
			await pad("recenter");
			assert.equal((await stateOf()).camera.angle, rest.angle);
		};
		await axes(8, -8, 9, 6, 4, 0);
		await p.waitForTimeout(100);
		assert.deepEqual((await stateOf()).camera, rest);
		await axes(0, 0, 85, -65, 0, 66);
		await p.waitForTimeout(320);
		await neutral();
		const orbit = (await stateOf()).camera;
		assert.ok(orbit.angle !== rest.angle && orbit.lean !== rest.lean && orbit.distance < rest.distance);
		await pad("recenter");
		await p.waitForTimeout(620);
		// The stick's exact heading picks the island, whoever owns it.
		const aim = await p.evaluate(() => {
			const { g, id, view } = inspectMatch();
			const near = g.edges.filter((e) => e.a === id || e.b === id).map((e) => g.nodes[e.a === id ? e.b : e.a]);
			const [x, y] = [view.direction(g.nodes[id], near[0])].map((d) => Array.isArray(d) ? d : [d.x, d.y])[0];
			const r = Math.hypot(x, y);
			return [(x * 95) / r, (y * 95) / r];
		});
		await axes(...aim);
		await p.waitForFunction(() => inspectMatch().picked.island !== 0);
		await neutral();
		await p.screenshot({ path: "pad-aim.png" });
		await pad("lb");
		assert.equal((await stateOf()).picked.island, 0);
		const target = await seek(p, "Attack", true);
		assert.notEqual((await stateOf()).g.nodes[target].owner, 0);
		// A stick still held from pointing must not change the choice or the troops.
		assert.match(await chosen(p), /Attack/);
		const review = await p.evaluate((aim) => {
			tvAxes(aim);
			tvAction("tour", true);
			tvAxes(aim);
			return inspectMatch();
		}, aim);
		assert.equal(review.mode, "review");
		await p.waitForTimeout(200);
		assert.equal((await stateOf()).count, review.count);
		await neutral();
		await pad("back", "back");
		assert.equal((await stateOf()).mode, "select");
		assert.equal((await stateOf()).picked.island, target);
		await pad("lb");
		await pad("seed", "tour");
		const lot = (await stateOf()).placement;
		await axes(66, -66);
		await p.waitForTimeout(140);
		await neutral();
		const moved = (await stateOf()).placement;
		assert.equal(moved.x, lot.x + 1);
		assert.equal(moved.z, lot.z - 1);
		await axes(0, 0, 0, 0, 0, 0, -100, 0);
		await p.waitForTimeout(140);
		await neutral();
		assert.equal((await stateOf()).placement.x, lot.x);
		await pad("back", "back", "back");
		assert.equal((await stateOf()).g.orders, 2);
		await p.reload();
		await p.waitForFunction(() => window.tvAction);
		console.log(
			"Dual sticks, projected targeting, zoom, diagonal placement and hat passed",
		);

		assert.match(await p.locator("#keys").innerText(), /Hold OK/);

		await press("build", "right", "right");
		await snap("armory");
		assert.match(await p.locator("#list .chosen").innerText(), /\+4 defense/i);
		await press("right");
		await snap("keep");
		await press("right");
		await snap("watchtower");
		assert.match(await p.locator("#order").innerText(), /Watchtower/i);
		assert.match(await p.locator("#list .chosen").innerText(), /\+2 defense/i);
		await press("right");
		assert.match(await p.locator("#order").innerText(), /Grand Clock/i);
		await press(
			"right",
			"right",
			"tour",
			"capture",
			"capture",
			"back",
			"tour",
			"down",
			"tour",
			"build",
			"left",
			"tour",
			"tour",
		);
		// The second building brings a level and a choice of two rewards.
		assert.equal((await stateOf()).mode, "reward");
		assert.match(await p.locator("#modal .selected").innerText(), /Market/);
		await press("right");
		assert.match(await p.locator("#modal .selected").innerText(), /Militia/);
		await press("back");
		assert.equal((await stateOf()).mode, "place");
		await press("tour");
		await snap("reward");
		await press("tour");
		const city = await p.evaluate(() => inspectMatch());
		assert.deepEqual(
			city.g.nodes[0].built.map((p) => p.kind),
			["Farm", "Depot"],
		);
		assert.equal(city.mode, "result");
		await watch();
		assert.equal(city.g.lastOrder.kind, "Depot");
		assert.match(await p.locator("#order").innerText(), /Guildhall built/i);
		await press("tour");
		assert.equal((await stateOf()).mode, "pass");
		await watch();
		await snap("settlement");
		await p.reload();
		await p.waitForFunction(() => window.tvAction);
		await press("tour");
		await choose(p, "Build");
		await press("right");
		await snap("blueprint");
		await press("tour", "capture");
		await snap("rotate");
		await press("tour");
		assert.equal(await p.evaluate(() => inspectMatch().mode), "place");
		assert.equal(await p.evaluate(() => inspectMatch().g.orders), 2);
		await press("back", "back", "back");
		// Hold OK opens the turn menu. The whole world keeps the same directions.
		await press("capture");
		await choose(p, "Whole world");
		assert.ok((await stateOf()).far);
		assert.equal((await stateOf()).camera.angle, rest.angle);
		await snap("atlas");
		assert.equal(await p.locator(".token").count(), 33);
		await press("capture");
		await choose(p, "Zoom in");
		assert.equal((await stateOf()).far, false);
		const taken = await seek(p, "Attack");
		await choose(p, "Attack");
		await snap("review");
		await press("tour");
		await p.waitForFunction((id) => inspectMatch().mode === "select" && inspectMatch().g.nodes[id].owner === 0, taken);
		await snap("landing");
		assert.equal((await stateOf()).picked.island, taken);
		await pad("lb");
		assert.equal((await stateOf()).picked.island, 0);
		await pad("rb");
		assert.equal((await stateOf()).picked.island, taken);
		await press("capture", "up");
		assert.match(await chosen(p), /Whole world/);
		await press("back");
		// Choosing from the list is deciding: the price was already on it.
		await pad("lb");
		await press("tour");
		await choose(p, "Break bridge");
		assert.equal((await stateOf()).mode, "result");
		assert.equal((await stateOf()).g.lastOrder.type, "cut");
		await press("tour");
		const state = await stateOf();
		assert.equal(state.mode, "pass");
		assert.equal(state.g.ore[0], 1);
		assert.equal(state.g.player, 1);
		assert.ok(state.g.edges.some((e) => e.broken));
		await press("tour", "back", "down", "down", "tour");
		await snap("rules");
		await press("back", "down", "tour");
		await press("up", "left", "left", "tour"); // Two players
		await press("down", "right", "tour", "down", "down", "down", "left", "tour"); // P2 human
		await press("capture"); // Hold OK starts from anywhere.
		assert.equal(await p.evaluate(() => inspectMatch().g.players), 2);
		await press("back", "down", "down", "tour");
		assert.equal(await p.locator(".guide").count(), 1);
		await press("back", "back");
		assert.equal((await stateOf()).mode, "select");
		assert.equal(await p.evaluate(() => inspectMatch().g.players), 2);
		// Complete a two-player match using the TV gamepad interface alone.
		// Two orders here, so the second one ends the turn.
		await p.evaluate(() => {
			const { g } = inspectMatch();
			g.orders = 2;
			g.ore[0] = 4;
			// Coronation opens the Guildhall, whose point decides this match.
			g.crafts[0].push("coronation");
		});
		await pad("tour");
		await choose(p, "Recruit", true);
		assert.equal((await stateOf()).g.ore[0], 2);
		await pad("seed", "left", "tour", "tour");
		assert.equal((await stateOf()).mode, "result");
		await pad("tour");
		assert.equal((await stateOf()).mode, "pass");
		for (let turn = 1; turn < 20; turn++) {
			await pad("tour", "map");
			await choose(p, "End turn", true);
			await pad("tour");
			if (turn % 2 === 1 && turn < 19) {
				assert.equal((await stateOf()).mode, "casting");
				assert.match(await p.locator("#order").innerText(), /Wild weather/i);
				await p.waitForFunction(() => inspectMatch().mode === "pass");
			}
		}
		assert.equal((await stateOf()).mode, "done");
		assert.match(await p.locator("#order").innerText(), /Ember wins/);
		// The final screen points to the winner, not to whoever moved last.
		assert.deepEqual(
			await p.evaluate(() => {
				const { g } = inspectMatch();
				const color = (el) => getComputedStyle(el).getPropertyValue("--color").trim();
				const first = document.querySelector("#scores .box");
				return {
					last: g.player,
					active: [...document.querySelectorAll("#scores .box")].map((el) => el.classList.contains("active")),
					bar: getComputedStyle(document.body).getPropertyValue("--player").trim() === color(first),
					cursors: document.querySelectorAll(".token.dest").length,
					stock: document.querySelector("#stock").hidden,
					lit: [...document.querySelectorAll(".token.candidate")].every((el) => g.nodes[el.dataset.id].owner === 0),
				};
			}),
			{ last: 1, active: [true, false], bar: true, cursors: 0, stock: true, lit: true },
		);
		assert.equal(await p.locator("#list.awards p").count(), 2);
		console.log("Two-player gamepad match passed through final scoring");
		// Start from the results menu and play through the CPU turns with the pad.
		await pad("back", "down", "down", "tour");
		await pad("up", "right", "right", "tour"); // Four players
		// P2 is still a guest. Pick Raider for P3 and Warden for P4.
		await pad("down", "right", "right", "tour", "down", "down", "down", "right", "tour");
		await pad("rb", "down", "left", "tour");
		await snap("captains");
		await pad("map");
		assert.deepEqual((await stateOf()).g.captains, [
			null,
			null,
			"raider",
			"warden",
		]);
		assert.equal((await stateOf()).g.preset, undefined);
		let watched = false;
		for (let turns = 0; turns < 90; turns++) {
			const s = await stateOf();
			if (s.mode === "done") break;
			if (s.mode === "pass") {
				await pad("tour");
				continue;
			}
			if (s.mode === "casting") {
				await p.waitForFunction(() => inspectMatch().mode !== "casting");
				continue;
			}
			if (s.mode === "storm" && s.g.player < 2) {
				await pad("up", "tour");
				continue;
			}
			if (s.mode === "select") {
				await pad("map", "tour", "tour");
				continue;
			}
			assert.ok(["storm", "cpu", "casting"].includes(s.mode));
			if (!watched && s.mode === "cpu") {
				await watch();
				watched = true;
			}
			await pad("tour");
			await p.waitForFunction(() =>
				["pass", "done"].includes(inspectMatch().mode),
			);
		}
		assert.equal((await stateOf()).mode, "done");
		assert.ok(watched);
		await watch();
		assert.match(await p.locator("#order").innerText(), /wins|tie/);
		console.log(
			"Free-for-all gamepad match with two CPUs passed through final scoring",
		);
		// Switch combat in place. A seeded underdog attack makes the story reproducible.
		await pad("back", "down", "down", "tour");
		await pad("right", "right", "right", "right", "down", "down", "right", "tour"); // High Chance
		await pad("map");
		assert.equal((await stateOf()).g.chance, true);
		await pad("back", "up", "up", "up", "tour", "right");
		assert.equal((await stateOf()).g.chance, false);
		await pad("tour", "back", "back");
		await p.evaluate(() => {
			const { g } = inspectMatch();
			g.rollState = 0;
			// Keep the underdog story's two-troop garrison from before lighter neutrals.
			const n = g.nodes.find((n) => n.name === "Glassvale");
			n.units = 2;
			inspectMatch().picked.island = n.id;
		});
		await pad("tour");
		await choose(p, "Attack", true);
		await pad("left", "left", "left", "left", "left", "left");
		await snap("chance-preview");
		assert.match(await p.locator("#order").innerText(), /26% to capture/);
		assert.equal((await stateOf()).g.rollState, 0);
		await pad("tour");
		// The soldiers act the upset out first, slowly on a software renderer.
		await p.waitForSelector("#battle.story", { timeout: 20000 });
		await snap("chance-upset");
		await pad("tour");
		assert.equal((await stateOf()).g.orders, 2);
		// Measure the effects signal without playing through speakers.
		await p.addInitScript(() => {
			const connect = AudioNode.prototype.connect;
			window.meters = [];
			AudioNode.prototype.connect = function (dest, ...args) {
				if (dest instanceof AudioDestinationNode) {
					const analyser = this.context.createAnalyser();
					connect.call(this, analyser);
					window.meters.push(analyser);
				}
				return connect.call(this, dest, ...args);
			};
			window.levels = () =>
				window.meters.map((m) => {
					const samples = new Float32Array(m.fftSize);
					m.getFloatTimeDomainData(samples);
					return Math.max(...samples.map(Math.abs));
				});
		});
		const playUrl = "file://" + __dirname + "/Kingdoms.html?tv";
		await p.goto(playUrl + "&pad");
		await p.waitForFunction(() => window.tvAction);
		await pad("down", "tour");
		for (let chapter = 0; chapter <= 9; chapter++) {
			await snap("guide-" + chapter);
			assert.equal(await p.locator(".guide").count(), 1);
			assert.ok(
				await p.evaluate(() => {
					const panel = document.querySelector(".guide");
					return (
						panel.scrollHeight <= panel.clientHeight + 1 &&
						panel.getBoundingClientRect().bottom <= innerHeight
					);
				}),
			);
			await pad("tour");
		}
		assert.equal(await p.locator(".guide:visible").count(), 0);
		await pad("up", "tour", "map", "back"); // Start a new match, then pause.
		// Menu sounds are shorter than one slow frame, so step until one is heard.
		const heard = await p.evaluate(async () => {
			for (let i = 0; i < 60; i++) {
				tvAction("down", true);
				tvAction("up", true);
				for (let j = 0; j < 4; j++) {
					await new Promise((done) => setTimeout(done, 15));
					if (levels().length === 1 && levels()[0] > 0.0001) return true;
				}
			}
			return false;
		});
		assert.ok(heard, "menu sounds reach the speakers");
		await snap("pad-options");
		await pad("up", "up", "up", "tour", "down", "tour");
		assert.match(
			await p.locator("#modal .selected").innerText(),
			/Sound effects\s+.*Off/,
		);
		await p.waitForTimeout(800);
		assert.ok(await p.evaluate(() => levels().every((n) => n < 0.0001)));
		await pad("tour", "back", "back");
		console.log("Illustrated guide, sound effects and mute control passed");
		await p.keyboard.press("b");
		// The balanced four-player start is Duskcrest. A new kingdom knows the Farm and the Watchtower.
		await p.keyboard.press("ArrowRight");
		await p.keyboard.press("ArrowRight");
		await p.keyboard.press("Enter");
		await p.keyboard.press("r");
		await p.keyboard.press("Escape");
		await press("tour");
		await snap("position");
		await press("tour");
		const saved = () =>
			p.evaluate(() => JSON.parse(localStorage.getItem("cascades-match-v1")));
		const match = await saved();
		assert.equal(match.g.orders, 2);
		assert.equal(match.g.ore[0], 2);
		assert.equal(match.g.nodes[match.id].built[0].kind, "Watchtower");
		await p.reload();
		await p.waitForFunction(() => window.tvAction);
		await press("tour");
		assert.match(await p.locator("#stock").innerText(), /2 ore .* 2 actions/);
		await press("build");
		for (
			let n = 0;
			n < 7 && !(await p.locator("#list .chosen").innerText()).includes("Farm");
			n++
		)
			await press("right");
		assert.match(await p.locator("#list .chosen").innerText(), /Farm · 2 ore/);
		// What Ramparts and Coronation open isn't offered yet.
		assert.doesNotMatch(await p.locator("#list").innerText(), /Armory|Guildhall/);
		await press(
			"back",
			"back",
			"back",
			"down",
			"down",
			"down",
			"down",
			"tour",
			"down",
			"tour",
		);
		const restored = await saved();
		assert.deepEqual(restored.g.nodes[match.id], match.g.nodes[match.id]);
		assert.deepEqual(errors, []);
		console.log(
			"Construction, cancellation, match reload, controls and routes passed",
		);
	} finally {
		await browser.close();
	}
})();
