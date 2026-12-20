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
				for (let i = 2; i <= 9; i++) {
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
			const find = (title) => pages.find((p) => p.replace(/\s+/g, " ").includes(" OF 10 " + title + " ")) ?? "";
			const build = find("Build"),
				point = find("Point, then choose");
			assert.match(find("What islands give"), /Capital/);
			assert.match(build, /Ore Rig/);
			assert.match(build, /Guildhall/);
			assert.match(build, /Grand Clock/);
			assert.match(find("Crafts"), /Windrid/);
			assert.doesNotMatch(all, /\b(factory|factories|depot)\b/i);
			if (kind !== "TV remote") assert.doesNotMatch(all, /\bOK\b|\bremote\b/i);
			if (kind !== "Gamepad")
				assert.doesNotMatch(all, /D-pad|\bLB\b|\bRB\b|\bLT\b|\bRT\b/);
			if (kind === "Keyboard") {
				assert.match(point, /Enter/);
				assert.match(point, /M opens the turn menu/);
				assert.match(build, /Press R to turn it/);
			}
			if (kind === "Touch") assert.match(point, /Pinch and twist/);
			if (kind === "TV remote") {
				assert.match(point, /Hold OK for the turn menu/);
				assert.match(build, /Hold OK to turn it/);
			}
			if (kind === "Gamepad") assert.match(build, /LB or RB/);
			if (tablet) await page.locator('.guideNav [data-key="back"]').tap();
			else await press("back");
			await choose(page.locator('nav [data-action="new"]'));
			await choose(page.locator('[data-pick="start:0"]'));
			const hints = () => page.locator("#keys").innerText();
			assert.match(
				await hints(),
				kind === "Keyboard"
					? /Enter +Choose/
					: kind === "TV remote"
						? /Hold OK +Turn menu/
						: kind === "Touch"
							? /Recruit 3/
							: /Y +Turn menu/,
			);
			if (kind === "Keyboard") {
				await page.keyboard.press("m");
				assert.match(await hints(), /Esc +Close/);
				await page.keyboard.press("Escape");
				await page.keyboard.press("b");
				await page.keyboard.press("Enter");
				assert.match(await hints(), /R +Rotate/);
				for (let i = 0; i < 4; i++) await page.keyboard.press("Escape");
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
