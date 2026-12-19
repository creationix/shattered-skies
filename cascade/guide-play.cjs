const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");

(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	const url =
		process.env.PLAY_URL ||
		pathToFileURL(__dirname + "/../site/play/index.html").href;
	try {
		for (const [kind, query, tablet] of [
			["Keyboard", "", false],
			["Touch", "", true],
			["Touch", "?native&touch", true],
			["TV remote", "?tv&native", false],
			["Gamepad", "?tv&native&pad", false],
		]) {
			const page = await browser.newPage({
				viewport: tablet
					? { width: 1133, height: 744 }
					: { width: 1280, height: 720 },
				hasTouch: tablet,
				isMobile: tablet,
			});
			const errors = [];
			page.on("pageerror", (e) => errors.push(e.message));
			await page.addInitScript((tablet) => {
				if (tablet) {
					// iPadOS in desktop browsing mode with an attached trackpad.
					Object.defineProperty(navigator, "platform", { value: "MacIntel" });
					Object.defineProperty(navigator, "maxTouchPoints", { value: 5 });
					const media = window.matchMedia.bind(window);
					window.matchMedia = (q) =>
						media(q === "(pointer: coarse)" ? "(pointer: fine)" : q);
				}
				const pad = {
					connected: true,
					mapping: "standard",
					index: 0,
					buttons: Array.from({ length: 18 }, () => ({
						value: 0,
						pressed: false,
					})),
					axes: [0, 0, 0, 0],
				};
				window.pads = [];
				window.connect = () => (window.pads = [pad]);
				Object.defineProperty(navigator, "getGamepads", {
					value: () => window.pads,
				});
			}, tablet);
			await page.goto(url + query);
			const choose = (locator) => tablet ? locator.tap() : locator.click();
			await choose(page.locator('nav [data-action="help"]'));
			const guide = page.locator(".guide");
			await guide.waitFor({ timeout: 10000 });
			const press = (k) =>
				page.evaluate(
					([k, pad]) => window.tvAction(k, pad),
					[k, kind === "Gamepad"],
				);
			if (tablet) await page.locator('.guideNav [data-key="tour"]').tap();
			else if (kind === "Keyboard") await page.keyboard.press("Enter");
			else await press("tour");
			const title = page.locator(".guideTitle small");
			const expectKind = async (name) =>
				assert.ok(
					(await title.innerText()).startsWith(name.toUpperCase()),
					await title.innerText(),
				);
			await expectKind(kind);
			if (process.env.SHOTS)
				await page.screenshot({
					path: process.env.SHOTS + "/guide-" + kind.split(" ")[0] + ".png",
				});
			if (!query) {
				const switchTo = async (name) =>
					page.waitForFunction(
						(t) =>
							document
								.querySelector(".guideTitle small")
								.textContent.startsWith(t),
						name.toUpperCase(),
						{ timeout: 4000 },
					);
				await page.evaluate(() => window.connect());
				await switchTo("Gamepad");
				await page.evaluate(() => (window.pads = []));
				await switchTo(kind);
				await page.evaluate(() => window.tvAction("left", true));
				await page.keyboard.press("ArrowRight");
				await page.evaluate(() => window.tvAxes([10, 0, 0, 0]));
				await page.evaluate(() => new Promise(requestAnimationFrame));
				await expectKind("Keyboard");
				if (tablet) {
					await page.touchscreen.tap(30, 200);
					await page.locator('.guideNav [data-key="left"]').tap();
					await page.locator('.guideNav [data-key="tour"]').tap();
					await expectKind("Touch");
				}
			}
			const pages = await page.evaluate((kind) => {
				const all = [];
				const panel = document.querySelector(".guide");
				all.push(panel.innerText);
				for (let i = 2; i <= 8; i++) {
					if (kind === "Touch")
						document.querySelector('.guideNav [data-key="tour"]').click();
					else window.tvAction("right", kind === "Gamepad");
					const guide = document.querySelector(".guide");
					if (
						guide.scrollHeight > guide.clientHeight + 1 ||
						guide.getBoundingClientRect().bottom > innerHeight
					)
						throw Error("Clipped " + kind + " page " + i);
					all.push(guide.innerText);
				}
				return all;
			}, kind);
			const all = pages.join("\n");
			assert.match(pages[4], /Ore Rig/);
			assert.match(pages[4], /Guildhall/);
			assert.match(pages[4], /Grand Clock/);
			assert.match(pages[5], /Windrid/);
			assert.match(pages[6], /Capital/);
			assert.doesNotMatch(all, /\b(factory|factories|depot)\b/i);
			if (kind !== "TV remote") assert.doesNotMatch(all, /\bOK\b|\bremote\b/i);
			if (kind !== "Gamepad")
				assert.doesNotMatch(all, /D-pad|\bLB\b|\bRB\b|\bLT\b|\bRT\b/);
			if (kind === "Keyboard") {
				assert.match(pages[0], /Enter/);
				assert.match(pages[0], /Esc/);
				assert.match(pages[1], /Build\s+B\s+Crafts\s+Ore only\s+Island map\s+M/);
				assert.match(pages[4], /Press R to rotate/);
			}
			if (kind === "Touch") assert.match(pages[0], /Pinch to zoom and twist/);
			if (kind === "TV remote") assert.match(pages[4], /Hold OK/);
			if (kind === "Gamepad") assert.match(pages[4], /LB or RB/);
			if (tablet) await page.locator('.guideNav [data-key="back"]').tap();
			else await press("back");
			await choose(page.locator('nav [data-action="new"]'));
			await choose(page.locator('[data-pick="start:0"]'));
			const hints = () => page.locator("#keys").innerText();
			assert.match(
				await hints(),
				kind === "Keyboard"
					? /Enter +Review/
					: kind === "TV remote"
						? /Hold OK/
						: kind === "Touch"
							? /Recruit 3/
							: /Y +Map/,
			);
			if (kind === "Keyboard") {
				await page.keyboard.press("m");
				assert.match(await hints(), /Esc +Cancel/);
				await page.keyboard.press("Escape");
				await page.keyboard.press("b");
				await page.keyboard.press("Enter");
				assert.match(await hints(), /R +Rotate/);
				await page.keyboard.press("Escape");
				await page.keyboard.press("Escape");
				await page.keyboard.press("Escape");
				await page.locator('[data-action="help"]').click();
				await page.locator('.guideNav [data-key="tour"]').click();
				await expectKind("Keyboard");
			}
			assert.deepEqual(errors, []);
			console.log(kind + " guide and board prompts passed");
			await page.close();
		}
	} finally {
		await browser.close();
	}
})();
