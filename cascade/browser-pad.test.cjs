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
			localStorage.setItem("sky-music", "off");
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
				pathToFileURL(__dirname + "/../site/index.html").href) + "?test",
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
			await send([b]);
			await send();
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
