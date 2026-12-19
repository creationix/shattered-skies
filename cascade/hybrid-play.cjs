// Chromium on a laptop with a fine primary pointer and a secondary touchscreen.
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
			viewport: { width: 1366, height: 768 },
			isMobile: false,
			hasTouch: true,
		});
		page.setDefaultTimeout(8000);
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		await page.addInitScript(() => {
			Object.defineProperty(navigator, "platform", { value: "Win32" });
			Object.defineProperty(navigator, "maxTouchPoints", { value: 10 });
			const media = window.matchMedia.bind(window);
			window.matchMedia = (q) => media(q === "(pointer: coarse)" ? "not all" : q);
		});
		const url = process.env.PLAY_URL ||
			pathToFileURL(__dirname + "/../site/play/index.html").href;
		await page.goto(url + "?test");
		await page.waitForFunction(() => !!window.inspectMatch);
		const touched = () =>
			page.evaluate(() => document.body.classList.contains("touch"));
		const hints = () => page.locator("#keys").innerText();
		const state = () =>
			page.evaluate(() => ({ ...inspectMatch(), view: undefined }));
		const cdp = await page.context().newCDPSession(page);
		const finger = (type, ...points) => cdp.send("Input.dispatchTouchEvent", {
			type: "touch" + type, touchPoints: points,
		});
		const original = await state();
		assert.equal(await touched(), false);
		assert.match(await hints(), /Enter +Review/);
		// The first finger already moves the view, and a mouse keeps its own hints.
		await finger("Start", {x: 890, y: 360});
		assert.equal(await touched(), true);
		assert.match(await hints(), /Recruit 3/);
		const before = (await state()).camera;
		await finger("Move", {x: 920, y: 360});
		await finger("Move", {x: 980, y: 360});
		await page.waitForFunction(
			(x) => inspectMatch().view.cameraState().at[0] !== x,
			before.at[0],
		);
		await finger("End");
		await page.mouse.move(785, 440);
		assert.equal(await touched(), true);
		await page.keyboard.press("Shift");
		assert.equal(await touched(), false);
		assert.match(await hints(), /Enter +Review/);
		assert.deepEqual((await state()).camera, original.camera);

		// The tap that changes modes must still operate the original button.
		const mapButton = page.locator('#keys [data-key="capture"]');
		const rect = await mapButton.boundingBox();
		await finger("Start", {x: rect.x + rect.width/2, y: rect.y + rect.height/2});
		assert.deepEqual(await mapButton.boundingBox(), rect);
		await finger("End");
		assert.equal(await touched(), true);
		assert.match(await page.locator("#dock").innerText(), /Zoom in/);
		await page.keyboard.press("Shift");
		assert.equal(await touched(), false);
		assert.equal((await state()).mode, "select");
		assert.deepEqual((await state()).g, original.g);
		console.log("First finger, drag, key, mouse, map button and unchanged game passed");

		await page.keyboard.press("Escape");
		await page.locator('[data-action="help"]').tap();
		await page.locator('.guideNav [data-key="tour"]').tap();
		const title = () => page.locator(".guideTitle small").innerText();
		assert.match(await title(), /^TOUCH/);
		await page.keyboard.press("Shift");
		assert.match(await title(), /^KEYBOARD/);
		await page.touchscreen.tap(40, 220);
		assert.match(await title(), /^TOUCH/);
		await page.mouse.click(40, 220);
		assert.match(await title(), /^KEYBOARD/);
		assert.deepEqual(errors, []);
		console.log("First menu tap and live help switching passed");
	} finally {
		await browser.close();
	}
})();
