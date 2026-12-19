const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		for (const touch of [false, true]) {
			const page = await browser.newPage({
				viewport: touch
					? { width: 1133, height: 744 }
					: { width: 1280, height: 720 },
				hasTouch: touch,
				isMobile: touch,
			});
			const errors = [];
			page.on("pageerror", (e) => {
				console.error(e.message);
				errors.push(e.message);
			});
			const open = () =>
				page.waitForSelector("#modal.front nav", { timeout: 9000 });
			const saved = () =>
				page.evaluate(() =>
					JSON.parse(localStorage.getItem("cascades-match-v1")),
				);
			const fly = async () => {
				const before = await saved();
				await choose("fly");
				await page.waitForSelector("body.flying #flightRoute h1");
				assert.equal(await page.locator("#modal").isVisible(), false);
				assert.match(
					await page.locator("#flightHints").innerText(),
					/Main menu/,
				);
				// The controls fade after a moment. A tap on the sky brings them back.
				if (touch) {
					const leave = page.locator('#flightHints [data-key="back"]');
					const flying = () => page.locator("body.flying").count();
					for (let i = 0; i < 20 && (await flying()); i++) {
						if (!(await page.locator("#flight.hints").count()))
							await page.touchscreen.tap(560, 300);
						await leave.tap({ timeout: 4000 }).catch(() => {});
						await page.waitForTimeout(300);
					}
				}
				else await keys("right", "tour", "back");
				await open();
				assert.equal(
					await page.locator("nav .selected").innerText(),
					"Fly the Isles",
				);
				assert.deepEqual(await saved(), before);
			};
			const snap = async (name) => {
				if (process.env.SHOTS)
					await page.screenshot({
						path:
							process.env.SHOTS +
							"/" +
							name +
							(touch ? "-tablet" : "-tv") +
							".png",
					});
			};
			const keys = (...list) =>
				page.evaluate(
					(list) => list.forEach((key) => tvAction(key, true)),
					list,
				);
			const choose = async (action) => {
				if (touch)
					await page.locator('#modal [data-action="' + action + '"]').tap();
				else {
					const index = +(await page
						.locator('#modal [data-action="' + action + '"]')
						.getAttribute("data-row"));
					const row = +(await page
						.locator("#modal .selected[data-row]")
						.getAttribute("data-row"));
					await keys(
						...Array(Math.abs(index - row)).fill(row > index ? "up" : "down"),
						"tour",
					);
				}
			};
			if (touch && !process.env.PLAY_URL)
				await page.addInitScript(() => { window.skiesTouch = true; });
			await page.goto(
				(process.env.PLAY_URL ||
					pathToFileURL(__dirname + "/../site/play/index.html").href) +
					(touch ? "" : "?tv&native&pad"),
			);
			await open();
			const web = !!process.env.PLAY_URL;
			const version = page.locator(".gameVersion");
			assert.equal(await version.isVisible(), !web);
			if (!web) {
				assert.match(await version.innerText(), /^v[\d.]+ · Build \d+$/);
				const box = await version.boundingBox();
				const { width, height } = page.viewportSize();
				assert.ok(box.x > width * .65 && box.x + box.width < width);
				assert.ok(box.y > height * .85 && box.y + box.height < height);
			}
			assert.equal(await page.locator("nav button").count(), web ? 5 : 4);
			assert.equal(await page.locator("header").isVisible(), false);
			assert.equal(await saved(), null);
			await snap("launch");
			await fly();
			await choose("settings");
			assert.equal(await version.isVisible(), false);
			assert.equal(await page.locator('[data-action="light"]').count(), 0);
			await choose("return");
			assert.equal(await saved(), null);
			await choose("new");
			await snap("new");
			const seats = async () => [
				await page.locator(".card.human").count(),
				await page.locator(".card", { hasText: "Adaptive" }).count(),
			];
			assert.deepEqual(await seats(), [1, 3]);
			await keys("up", "right", "right", "right", "right", "right", "right", "tour");
			assert.deepEqual(await seats(), [1, 9]);
			await keys("back");
			assert.equal(await saved(), null);
			await choose("new");
			// Leaving the screen kept the choices.
			assert.deepEqual(await seats(), [1, 9]);
			await keys("left", "left", "left", "left", "left", "left", "tour");
			await keys(...Array(10).fill("down"));
			assert.doesNotMatch(
				await page.locator("#modal").innerText(),
				/replaces the current match/,
			);
			await keys("tour");
			assert.ok(!("mood" in (await saved())));
			const g = (await saved()).g;
			assert.deepEqual(g.captains, [null, "adaptive", "adaptive", "adaptive"]);
			assert.equal(g.orders, 3);
			await keys("back");
			await snap("pause");
			assert.equal(await page.locator("[data-row]").count(), web ? 8 : 7);
			await choose("restart");
			await keys("tour", "back");
			assert.deepEqual((await saved()).g, g);
			await page.reload();
			await open();
			await snap("continue");
			assert.ok(
				await page
					.locator("nav")
					.evaluate((el) => el.getBoundingClientRect().bottom < innerHeight),
			);
			assert.match(
				await page.locator("nav .selected").innerText(),
				/Continue.*Round.*P1/s,
			);
			await fly();
			await choose("new");
			await keys("left", "back");
			await choose("settings");
			assert.equal(await page.locator('[data-action="light"]').count(), 0);
			await choose("return");
			assert.deepEqual((await saved()).g, g);
			await choose("continue");
			assert.ok(await page.locator(touch ? "#dock" : "#orders").isVisible());
			await keys("back");
			await choose("new");
			await keys("right", "right", "right", "right", "down", "down", "down");
			await keys("right", "tour", "down", "tour");
			assert.equal((await saved()).g.preset, "alliance");
			assert.deepEqual((await saved()).g.computers, [false, true, true, true]);
			await keys("back");
			await choose("settings");
			assert.doesNotMatch(await page.locator("#modal").innerText(), /Lighting/);
			await choose("split");
			assert.equal((await saved()).g.preset, "rivals");
			assert.deepEqual(errors, []);
			console.log(
				(touch ? "Tablet" : "TV") +
					" title, settings, defaults, restart cancellation, continue and teams passed",
			);
			await page.close();
		}
	} finally {
		await browser.close();
	}
})();
