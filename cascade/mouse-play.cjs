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
		const reset = async () => {
			await p.keyboard.press("0");
			assert.deepEqual(await camera(), initial.camera);
		};
		const drag = async (x, y, dx, dy, button = "left") => {
			await p.mouse.move(x, y);
			await p.mouse.down({ button });
			await p.mouse.move(x + dx, y + dy, { steps: 5 });
			await p.mouse.up({ button });
		};
		if (process.env.SHOTS)
			await p.screenshot({ path: process.env.SHOTS + "/mouse.png" });
		await drag(520, 350, 150, 60);
		const orbit = await camera();
		assert.ok(Math.abs(orbit.yaw) > 0.5 && Math.abs(orbit.tilt) > 0.1);
		assert.equal(orbit.shiftX, 0);
		assert.equal((await state()).mode, "select");
		await p.mouse.move(440, 300);
		await p.mouse.wheel(0, -110);
		await p.waitForFunction(() => inspectMatch().camera.zoom < 0.95);
		const zoomed = await camera();
		assert.ok(Math.abs(zoomed.shiftX) > 0.1);
		await p.mouse.wheel(0, 110);
		await p.waitForFunction(() => inspectMatch().camera.zoom > 0.99);
		assert.ok(Math.abs((await camera()).shiftX) < 1e-6);
		await reset();
		await p.mouse.wheel(90, 0);
		await p.waitForFunction(() => Math.abs(inspectMatch().camera.yaw) > 0.1);
		await reset();
		await p.keyboard.down("Shift");
		await drag(400, 300, 125, -50);
		await p.keyboard.up("Shift");
		assert.ok((await camera()).shiftX < -1);
		assert.equal((await camera()).yaw, 0);
		await reset();
		await drag(410, 300, 100, 50, "right");
		assert.ok((await camera()).shiftX < -1);
		await reset();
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
		assert.ok(Math.abs((await camera()).zoom - 1 / 1.6) < 1e-5);
		await reset();
		await p.keyboard.press("m");
		await drag(460, 300, 130, 20);
		assert.ok((await state()).wide && Math.abs((await camera()).shiftX) > 1);
		assert.equal((await camera()).yaw, 0);
		await p.keyboard.press("Escape");
		await p.keyboard.press("b");
		await drag(390, 300, 130, 50);
		assert.equal((await camera()).yaw, 0);
		assert.ok(Math.abs((await camera()).shiftX) > 1);
		await p.keyboard.press("Escape");
		await p.waitForTimeout(650);
		const label = p.locator('#labels [data-id="4"]');
		const dest = await label.boundingBox();
		await p.mouse.click(dest.x + dest.width / 2, dest.y + dest.height / 2);
		assert.equal((await state()).mode, "inspect");
		assert.match(await p.locator("#keys").innerText(), /Esc/i);
		await p.keyboard.press("Escape");
		assert.deepEqual((await state()).g, initial.g);
		await p.reload();
		await p.waitForFunction(() => !!window.inspectMatch);
		// Freeze the order timer while sending real pointer events. On a slow
		// software renderer the computer can finish a farm during a drag.
		await p.clock.install({ time: new Date(2026, 1, 1) });
		await p.clock.pauseAt(new Date(2026, 1, 1, 0, 1));
		await p.evaluate(() => {
			inspectMatch().g.computers = [false, true, false, false];
			for (const a of ["up", "tour", "tour"]) tvAction(a);
		});
		const waiting = await state();
		assert.equal(waiting.mode, "cpu");
		await drag(420, 310, 125, 0);
		assert.ok(Math.abs((await camera()).yaw) > 0.5);
		await reset();
		await p.keyboard.press("ArrowLeft");
		assert.ok((await camera()).yaw < 0);
		assert.deepEqual((await state()).g, waiting.g);
		await p.keyboard.press("Enter");
		await p.clock.resume();
		await p.waitForFunction(() => inspectMatch().mode === "pass");
		assert.equal((await camera()).yaw, 0);
		console.log("Mouse and arrow orbit during CPU play, fast forward and fresh handoff passed");
		assert.deepEqual(errors, []);
		console.log(
			"Mouse orbit, scroll, pinch, reset, board/map/grid panning and island clicks passed",
		);
	} finally {
		await browser.close();
	}
})();
