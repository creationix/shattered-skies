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
		const pad = page.locator("#touch");
		const hints = () => page.locator("#keys").innerText();
		const state = () => page.evaluate(() => inspectMatch());
		const cdp = await page.context().newCDPSession(page);
		const finger = (type, ...points) => cdp.send("Input.dispatchTouchEvent", {
			type: "touch" + type, touchPoints: points,
		});
		const original = await state();
		assert.equal(await pad.isVisible(), false);
		assert.match(await hints(), /Enter +Review/);
		await finger("Start", {x: 890, y: 360});
		assert.equal(await pad.isVisible(), true);
		assert.equal(await page.locator(".stick:visible").count(), 1);
		await finger("Move", {x: 980, y: 360});
		await page.waitForFunction(() => inspectMatch().camera.yaw > 0);
		await finger("End");
		await page.mouse.move(785, 440);
		assert.match(await hints(), /Right · Orbit/);
		await page.keyboard.press("Shift");
		assert.equal(await pad.isVisible(), false);
		assert.match(await hints(), /Enter +Review/);
		await page.keyboard.press("0");
		assert.deepEqual((await state()).camera, original.camera);

		// The tap that changes modes must still operate the original button.
		const mapButton = page.locator('#keys [data-key="capture"]');
		const rect = await mapButton.boundingBox();
		await finger("Start", {x: rect.x + rect.width/2, y: rect.y + rect.height/2});
		assert.equal(await pad.isVisible(), true);
		assert.deepEqual(await mapButton.boundingBox(), rect);
		await finger("End");
		assert.ok((await state()).wide);
		assert.equal(await pad.isVisible(), true);
		await page.locator('#keys [data-key="back"]').click();
		assert.equal((await state()).wide, false);
		assert.equal(await pad.isVisible(), false);
		await page.evaluate(() => document.dispatchEvent(new Event("touchstart")));
		assert.equal(await pad.isVisible(), true);
		await page.locator('#touch [data-action="tour"]').click();
		assert.equal(await pad.isVisible(), false);
		assert.equal((await state()).mode, "select");
		await finger("Start", {x: 250, y: 365});
		await page.keyboard.press("Shift");
		assert.equal(await pad.isVisible(), false);
		assert.equal(await page.locator(".stick:visible").count(), 0);
		await finger("End");
		assert.deepEqual((await state()).g, original.g);
		console.log("First finger, drag, key, mouse, map, touchstart and unchanged game passed");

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
