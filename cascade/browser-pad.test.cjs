const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { aim, choose } = require("./choose.cjs");
const { pathToFileURL } = require("node:url");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({
			viewport: { width: 1152, height: 648 },
		});
		const errors = [];
		page.on("pageerror", (e) => {
			console.log(e.message);
			errors.push(e.message);
		});
		await page.addInitScript(() => {
			localStorage.setItem("cascades-guide-v1", "seen");
			localStorage.setItem("sky-effects", "off");
			const pad = {
				mapping: "standard",
				connected: true,
				index: 1,
				axes: [0, 0, 0, 0],
				buttons: Array.from({ length: 19 }, () => ({
					pressed: false,
					value: 0,
				})),
			};
			window.reads = 0;
			Object.defineProperty(navigator, "getGamepads", {
				value: () => {
					window.reads++;
					return [null, pad, null, null];
				},
			});
			window.changePad = (
				buttons = [],
				axes = [0, 0, 0, 0],
				connected = true,
			) => {
				pad.connected = connected;
				pad.axes = axes;
				pad.buttons.forEach((b, i) => {
					b.pressed = buttons.includes(i);
					b.value = +b.pressed;
				});
			};
		});
		await page.goto(
			(process.env.PLAY_URL ||
				pathToFileURL(__dirname + "/../site/play/index.html").href) + "?test",
		);
		await page.waitForFunction(() => window.reads > 1, null, {
			timeout: 15000,
		});
		const state = () => page.evaluate(() => inspectMatch());
		const send = async (buttons = [], axes, connected) => {
			await page.evaluate(
				async (args) => {
					window.changePad(...args);
					await new Promise((resolve) =>
						requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
					);
				},
				[buttons, axes, connected],
			);
		};
		const press = async (b) => {
			// Hold for exactly one poll. Two slow renders can exceed the
			// 355 ms D-pad repeat threshold on software WebGL.
			await page.evaluate(async (button) => {
				const frame = () => new Promise(requestAnimationFrame);
				window.changePad([button]);
				await frame();
				window.changePad();
				await frame();
			}, b);
		};
		const rest = (await state()).camera;
		await send([7], [0, 0, 0.65, 0.3]);
		await page.waitForTimeout(140);
		await send();
		const camera = (await state()).camera;
		assert.ok(
			camera.angle !== rest.angle && camera.distance < rest.distance && camera.lean !== rest.lean,
			JSON.stringify(camera),
		);
		await press(11);
		assert.equal((await state()).camera.angle, rest.angle);
		const home = (await state()).picked.island;
		const initial = (await state()).g;
		// The D-pad steps to an island nobody here owns and A shows its choices.
		await press(14);
		const there = (await state()).picked.island;
		assert.notEqual(there, home);
		assert.notEqual(initial.nodes[there].owner, 0);
		await aim(page, 1);
		await press(0);
		assert.equal((await state()).list.title, initial.nodes[1].name);
		await press(1);
		assert.equal((await state()).list, null);
		// LB goes home from anywhere, and the left stick points too.
		await press(4);
		assert.equal((await state()).picked.island, home);
		await send([], [-0.95, 0, 0, 0]);
		await page.waitForFunction((id) => inspectMatch().picked.island !== id, home);
		await send();
		await aim(page, home);
		await press(3);
		assert.equal((await state()).list.title, "Your turn");
		await choose(page, "Whole world", true);
		assert.ok((await state()).far);
		await press(3);
		await choose(page, "Zoom in", true);
		assert.equal((await state()).far, false);
		assert.deepEqual((await state()).g, initial);
		console.log("Stick and D-pad reached any island, its choices and the turn menu");
		await press(2);
		assert.equal((await state()).mode, "catalog");
		await press(1);
		await press(1);
		await press(9);
		assert.equal((await state()).mode, "menu");
		await press(1);
		await press(3);
		await press(0);
		await send([0]);
		assert.equal((await state()).mode, "pass");
		await send([0, 17]);
		await send([0], undefined, false);
		await send([0]);
		assert.equal((await state()).mode, "pass");
		await send();
		await press(0);
		assert.equal((await state()).mode, "select");
		assert.equal((await state()).g.player, 1);
		assert.deepEqual(errors, []);
		console.log(
			"Chrome standard pad, analog orbit/zoom, D-pad, menu, build, map, reconnect and fresh A passed",
		);
	} finally {
		await browser.close();
	}
})();
