const { chromium } = require("playwright");
const assert = require("node:assert/strict");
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
		await pad("back", "back");
		await snap("pad-play");
		// Drive the same two-stick / trigger samples as the Android bridge.
		const axes = (...values) => p.evaluate((v) => window.tvAxes(v), values);
		const stateOf = () => p.evaluate(() => inspectMatch());
		const neutral = async () => {
			await axes();
			await p.waitForTimeout(90);
		};
		const watch = async () => {
			const before = await stateOf();
			await axes(90, 0, 80, -35, 0, 80);
			await p.waitForFunction(() => inspectMatch().camera.zoom < 1, null, { timeout: 1200 });
			await axes();
			const after = await stateOf();
			assert.ok(after.camera.yaw > before.camera.yaw);
			assert.equal(after.mode, before.mode);
			assert.deepEqual(after.g, before.g);
			await pad("recenter");
			assert.equal((await stateOf()).camera.yaw, 0);
		};
		await axes(8, -8, 9, 6, 4, 0);
		await p.waitForTimeout(100);
		assert.deepEqual((await stateOf()).camera, {
			yaw: 0,
			tilt: 0,
			zoom: 1,
			shiftX: 0,
			shiftY: 0,
		});
		await axes(0, 0, 85, -65, 0, 66);
		await p.waitForTimeout(320);
		await neutral();
		const orbit = (await stateOf()).camera;
		assert.ok(orbit.yaw > 0 && orbit.tilt > 0 && orbit.zoom < 1);
		await pad("recenter");
		await p.waitForTimeout(620);
		const aim = await p.evaluate(() => {
			const center = (el) => {
				const r = el.getBoundingClientRect();
				return [r.x + r.width / 2, r.y + r.height / 2];
			};
			const [x, y] = center(document.querySelector(".source"));
			const choices = [...document.querySelectorAll(".neighbor")].map((el) => {
				const [u, v] = center(el);
				return { x: u - x, y: v - y, id: +el.dataset.id };
			});
			const target =
				choices.find((n) => Math.abs(n.x) > 10 && Math.abs(n.y) > 10) ||
				choices[0];
			const r = Math.hypot(target.x, target.y);
			return {
				id: target.id,
				axes: [(target.x * 95) / r, (target.y * 95) / r],
			};
		});
		await axes(...aim.axes);
		await p.waitForTimeout(230);
		assert.equal(+(await p.locator(".dest").getAttribute("data-id")), aim.id);
		await p.screenshot({ path: "pad-aim.png" });
		// Keep the stick held across a slow software-rendered screenshot.
		await axes(...aim.axes);
		await pad("tour");
		const review = await stateOf();
		assert.equal(review.mode, "review");
		await axes(...aim.axes);
		await p.waitForTimeout(200);
		assert.equal((await stateOf()).count, review.count);
		await pad("back");
		await neutral();
		await pad("map");
		await axes(0, 0, 80, 70, 0, 90);
		await p.waitForTimeout(250);
		await neutral();
		const mapCamera = (await stateOf()).camera;
		assert.ok(
			mapCamera.shiftX > 0 && mapCamera.shiftY > 0 && mapCamera.zoom < 1,
		);
		await pad("back", "seed", "tour");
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
		await pad("back", "back");
		assert.equal((await stateOf()).g.orders, 2);
		await p.reload();
		await p.waitForFunction(() => window.tvAction);
		console.log(
			"Dual sticks, projected targeting, zoom, map pan, diagonal placement and hat passed",
		);

		await press("right");
		assert.match(await p.locator("#keys").innerText(), /Hold OK/);

		await press("build", "right", "right");
		await snap("armory");
		assert.match(await p.locator("#order").innerText(), /\+4 defense/i);
		await press("right");
		await snap("keep");
		await press("right");
		await snap("watchtower");
		assert.match(await p.locator("#order").innerText(), /Watchtower/i);
		assert.match(await p.locator("#order").innerText(), /\+2 defense/i);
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
		await press("down", "down", "tour", "right");
		await snap("blueprint");
		await press("tour", "capture");
		await snap("rotate");
		await press("tour");
		assert.equal(await p.evaluate(() => inspectMatch().mode), "place");
		assert.equal(await p.evaluate(() => inspectMatch().g.orders), 2);
		await press("back", "back", "up", "up");
		await press("capture");
		await snap("atlas");
		for (let i = 0; i < 3; i++) {
			await pad("rb");
			assert.equal(await p.locator(".token").count(), 11);
		}
		await pad("rb");
		assert.equal(await p.locator(".token").count(), 33);
		// Heights without a holding leave the cursor on someone else's island.
		await pad("map");
		await press("tour", "tour", "left");
		await snap("review");
		await press("tour");
		await p.waitForFunction(() => inspectMatch().id === 1);
		await snap("landing");
		const landingIndex = await p.evaluate(() => inspectMatch().index);
		await pad("lb");
		assert.equal(await p.evaluate(() => inspectMatch().id), 0);
		await pad("rb");
		assert.equal(await p.evaluate(() => inspectMatch().id), 1);
		await pad("map", "rb");
		await snap("pad-map");
		assert.equal(await p.locator(".token").count(), 11);
		await pad("back");
		assert.equal(await p.evaluate(() => inspectMatch().id), 1);
		await pad("map");
		await pad("map", "tour");
		assert.equal(await p.evaluate(() => inspectMatch().id), 0);
		await pad("map", "rb", "rb", "tour");
		assert.equal(await p.evaluate(() => inspectMatch().id), 1);
		assert.equal(landingIndex, 0);
		await press("up", "up");
		assert.match(await p.locator("#orders .chosen").innerText(), /Extra action/);
		await press("up");
		assert.match(
			await p.locator("#orders .chosen").innerText(),
			/Break bridge/,
		);
		await press("up");
		assert.match(await p.locator("#orders .chosen").innerText(), /Island map/);
		await press("down", "tour", "tour");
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
		await press("down", "right", "tour", "down", "down", "left", "tour"); // P2 human
		await press("capture"); // Hold OK starts from anywhere.
		assert.equal(await p.evaluate(() => inspectMatch().g.players), 2);
		await press(
			"back",
			"down",
			"down",
			"tour",
			...Array(5).fill("right"),
			"capture",
		);
		assert.match(await p.locator("#keys").innerText(), /Construction demo/);
		await press("back");
		assert.equal(await p.evaluate(() => inspectMatch().g.players), 2);
		// Complete a two-player match using the TV gamepad interface alone.
		// Two orders here, so the second one ends the turn.
		await p.evaluate(() => {
			const { g } = inspectMatch();
			g.orders = 2;
			g.ore[0] = 4;
		});
		await pad("down");
		assert.match(await p.locator("#orders .chosen").innerText(), /Recruit/);
		await pad("tour", "tour");
		assert.equal((await stateOf()).g.ore[0], 2);
		await pad("seed", "left", "tour", "tour");
		assert.equal((await stateOf()).mode, "result");
		await pad("tour");
		assert.equal((await stateOf()).mode, "pass");
		for (let turn = 1; turn < 20; turn++) {
			await pad("tour", "up");
			assert.match(await p.locator("#orders .chosen").innerText(), /End turn/);
			await pad("tour", "tour");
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
		console.log("Two-player gamepad match passed through final scoring");
		// Start from the results menu and play through the CPU turns with the pad.
		await pad("back", "down", "down", "tour");
		await pad("up", "right", "right", "tour"); // Four players
		// P2 is still a guest. Pick Raider for P3 and Warden for P4.
		await pad("down", "right", "right", "tour", "down", "down", "right", "tour");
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
				await pad("up", "tour", "tour");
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
			g.nodes.find((n) => n.name === "Glassvale").units = 2;
		});
		await pad("tour", "left", "left", "left", "left", "left", "left");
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
		for (let chapter = 0; chapter <= 8; chapter++) {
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
		await p.waitForFunction(
			() => levels().length === 1 && levels().every((n) => n > 0.0001),
			null,
			{ timeout: 2200 },
		);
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
		// The balanced four-player start is Duskcrest. The armory fits here.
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
		assert.equal(match.g.ore[0], 1);
		assert.equal(match.g.nodes[match.id].built[0].kind, "Armory");
		await p.reload();
		await p.waitForFunction(() => window.tvAction);
		await press("tour");
		assert.match(await p.locator("#stock").innerText(), /1 ore .* 2 actions/);
		await press("build");
		for (
			let n = 0;
			n < 7 && !(await p.locator("#order").innerText()).includes("Ore Rig");
			n++
		)
			await press("right");
		assert.match(await p.locator("#order").innerText(), /Ore Rig/);
		assert.match(await p.locator("#order").innerText(), /Need more ore/);
		await press(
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
		await p.goto(playUrl + "&demo&construction");
		await p.waitForFunction(() => window.tvAction);
		await press("tour");
		assert.match(await p.locator("#stock").innerText(), /1 ore .* 2 actions/);
		assert.deepEqual(errors, []);
		console.log(
			"Construction, cancellation, demo exit, match reload, controls and routes passed",
		);
	} finally {
		await browser.close();
	}
})();
