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
		await press(13);
		assert.match(await page.locator("#orders .chosen").innerText(), /Recruit/);
		await press(12);
		await send([7], [0.82, 0.1, 0.65, 0.3]);
		await page.waitForTimeout(140);
		await send();
		const camera = (await state()).camera;
		assert.ok(
			camera.yaw > 0 && camera.zoom < 1 && camera.tilt < 0,
			JSON.stringify(camera),
		);
		await press(11);
		assert.equal((await state()).camera.zoom, 1);
		await page.waitForTimeout(650);
		const aim = await page.evaluate(() => {
			const center = (el) => {
				const r = el.getBoundingClientRect();
				return [r.x + r.width / 2, r.y + r.height / 2];
			};
			const [x, y] = center(document.querySelector(".source"));
			const target = document.querySelector(".dest");
			const [a, b] = center(target),
				d = Math.hypot(a - x, b - y);
			return {
				id: Number(target.dataset.id),
				axes: [(a - x) / d, (b - y) / d, 0, 0],
			};
		});
		const home = (await state()).id;
		await send([], aim.axes);
		assert.match(await page.locator("#keys").innerText(), /Y +Inspect/);
		await send([3], aim.axes);
		assert.equal((await state()).mode, "inspect");
		assert.equal((await state()).id, home);
		await send();
		await press(1);
		await page.evaluate((id) => {
			const { g } = inspectMatch();
			g.nodes[id].owner = g.player;
		}, aim.id);
		const initial = (await state()).g;
		// Let the camera return before aiming at the same place on screen.
		await page.waitForTimeout(650);
		await send([], aim.axes);
		assert.match(await page.locator("#keys").innerText(), /Y +Select/);
		await send([3], aim.axes);
		await send([], aim.axes);
		assert.equal((await state()).id, aim.id);
		assert.equal((await state()).wide, false);
		await send();
		await press(3);
		assert.ok((await state()).wide);
		await press(3);
		assert.equal((await state()).cursor, home);
		await send([3], aim.axes);
		await send();
		assert.equal((await state()).wide, false);
		assert.equal((await state()).id, home);
		assert.deepEqual((await state()).g, initial);
		console.log(
			"Aim + Y inspected a neutral island and selected owned islands on board and map without an order",
		);
		await press(3);
		assert.ok((await state()).wide);
		await press(1);
		await press(2);
		assert.equal((await state()).mode, "catalog");
		await press(1);
		await press(9);
		assert.equal((await state()).mode, "menu");
		await press(1);
		await press(12);
		assert.match(await page.locator("#orders .chosen").innerText(), /End turn/);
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
