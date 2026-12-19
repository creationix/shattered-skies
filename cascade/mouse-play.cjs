const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		await p.goto(pathToFileURL(__dirname + "/Kingdoms.html").href + "?test");
		await p.waitForFunction(() => !!window.inspectMatch);
		const state = () => p.evaluate(() => inspectMatch());
		const camera = async () => (await state()).camera;
		const initial = await state();
		const rest = initial.camera;
		const close = (a, b) => Math.abs(a - b) < 1e-6;
		const reset = async () => {
			await p.keyboard.press("0");
			const now = await camera();
			assert.ok(close(now.angle, rest.angle) && close(now.lean, rest.lean) && close(now.distance, rest.distance));
			return now;
		};
		const drag = async (x, y, dx, dy, button = "left") => {
			await p.mouse.move(x, y);
			await p.mouse.down({ button });
			await p.mouse.move(x + dx, y + dy, { steps: 5 });
			await p.mouse.up({ button });
		};
		if (process.env.SHOTS)
			await p.screenshot({ path: process.env.SHOTS + "/mouse.png" });
		// A plain drag moves the world and keeps its directions.
		await drag(400, 350, 150, 60);
		const moved = await camera();
		assert.notDeepEqual(moved.at, rest.at);
		assert.equal(moved.angle, rest.angle);
		assert.equal((await state()).list, null);
		assert.equal((await state()).mode, "select");
		// Right-drag and Shift-drag turn it.
		await reset();
		await drag(410, 300, 100, 50, "right");
		const turned = await camera();
		assert.ok(Math.abs(turned.angle - rest.angle) > 0.1 && turned.lean !== rest.lean);
		await reset();
		await p.keyboard.down("Shift");
		await drag(400, 300, 125, -50);
		await p.keyboard.up("Shift");
		assert.notEqual((await camera()).angle, rest.angle);
		const before = await reset();
		await p.mouse.move(440, 300);
		await p.mouse.wheel(0, -110);
		await p.waitForFunction((d) => inspectMatch().camera.distance < d * 0.97, before.distance);
		await p.mouse.wheel(0, 110);
		await p.waitForFunction((d) => inspectMatch().camera.distance > d * 0.99, before.distance);
		await p.mouse.wheel(90, 0);
		await p.waitForFunction((x) => inspectMatch().camera.at[0] !== x, before.at[0]);
		const still = await reset();
		await p.evaluate(() => {
			for (const [type, scale] of [
				["gesturestart", 1],
				["gesturechange", 1.2],
				["gesturechange", 1.6],
				["gestureend", 1.6],
			]) {
				const e = new MouseEvent(type, {
					clientX: 640,
					clientY: 360,
					cancelable: true,
				});
				Object.defineProperty(e, "scale", { value: scale });
				document.querySelector("canvas").dispatchEvent(e);
			}
		});
		assert.ok(Math.abs((await camera()).distance - still.distance / 1.6) < 1e-3);
		await reset();
		// Arranging a building has its own flat view.
		await p.keyboard.press("b");
		await drag(390, 300, 130, 50);
		assert.ok(Math.abs((await camera()).shiftX) > 1);
		await p.keyboard.press("Escape");
		await p.keyboard.press("Escape");
		await p.waitForTimeout(650);
		// One click points at an island and shows its choices. Open sky closes them.
		const dest = await p.locator('#labels [data-id="1"]').boundingBox();
		await p.mouse.click(dest.x + dest.width / 2, dest.y + dest.height / 2);
		assert.equal((await state()).picked.island, 1);
		assert.equal((await state()).list.title, initial.g.nodes[1].name);
		await p.locator("#list .act", { hasText: "Attack" }).click();
		assert.equal((await state()).mode, "review");
		await p.keyboard.press("Escape");
		await p.keyboard.press("Escape");
		assert.equal((await state()).list, null);
		assert.deepEqual((await state()).g, initial.g);
		await p.reload();
		await p.waitForFunction(() => !!window.inspectMatch);
		// Freeze the order timer while sending real pointer events. On a slow
		// software renderer the computer can finish a farm during a drag.
		await p.clock.install({ time: new Date(2026, 1, 1) });
		await p.clock.pauseAt(new Date(2026, 1, 1, 0, 1));
		await p.evaluate(() => {
			inspectMatch().g.computers = [false, true, false, false];
			for (const a of ["capture", "tour", "tour"]) tvAction(a);
		});
		const waiting = await state();
		assert.equal(waiting.mode, "cpu");
		await drag(420, 310, 125, 0);
		assert.equal((await camera()).angle, rest.angle);
		await drag(420, 310, 125, 0, "right");
		assert.notEqual((await camera()).angle, rest.angle);
		await reset();
		await p.keyboard.press("ArrowLeft");
		assert.notEqual((await camera()).angle, rest.angle);
		assert.deepEqual((await state()).g, waiting.g);
		await p.keyboard.press("Enter");
		await p.clock.resume();
		await p.waitForFunction(() => inspectMatch().mode === "pass");
		console.log("Mouse and arrow orbit during CPU play, fast forward and fresh handoff passed");
		assert.deepEqual(errors, []);
		console.log(
			"Mouse pan, turn, scroll, pinch, reset, grid panning and island clicks passed",
		);
	} finally {
		await browser.close();
	}
})();
