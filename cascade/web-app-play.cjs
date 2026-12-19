const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
	const context = await chromium.launchPersistentContext("", {
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
		viewport: { width: 1133, height: 744 },
		isMobile: true,
		hasTouch: true,
	});
	try {
		const page = await context.newPage();
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		const url = process.env.PLAY_URL && new URL("/play/", process.env.PLAY_URL).href;
		if (!url)
			await page.addInitScript(() => {
				window.appUpdate = Object.assign(new EventTarget(), {
					waiting: null,
					reload() {
						sessionStorage.reloaded = "yes";
						location.reload();
					},
				});
			});
		const ready = () => page.waitForSelector("#modal.front nav");
		const choose = (action) =>
			page.locator('#modal [data-action="' + action + '"]').tap();
		const keys = (...list) =>
			page.evaluate((list) => list.forEach((key) => tvAction(key, true)), list);
		const saved = () =>
			page.evaluate(() => JSON.parse(localStorage["cascades-match-v1"]));
		const offer = () =>
			page.evaluate(() => {
				appUpdate.waiting = "next";
				appUpdate.dispatchEvent(new Event("updatefound", { cancelable: true }));
			});
		if (url) {
			await page.goto(new URL("/", url).href);
			for (const choice of ["Fortify", "Risk", "Settle", "Cut"]) {
				await page.locator("summary").filter({ hasText: choice }).click();
				await page.waitForFunction(
					() =>
						document.querySelector("details[open]")?.dataset.src ===
						document.querySelector("figure img")?.getAttribute("src"),
				);
				await page.locator("figure img").evaluate((image) => image.decode());
			}
			await page.locator(".offline summary").click();
			await page.locator(".offline p").waitFor();
			await page.locator(".intro .cta").click();
			await page.waitForURL(url);
		} else {
			await page.goto(pathToFileURL(__dirname + "/../site/play/index.html").href);
		}
		await ready();
		assert.equal(
			await page.locator('meta[name="app-update"]').getAttribute("content"),
			"manual",
		);
		assert.equal(
			await page.evaluate(() => {
				const target = document.querySelector("nav button");
				const opts = { bubbles: true, cancelable: true };
				return (
					[
						new Event("gesturechange", opts),
						new WheelEvent("wheel", { ...opts, ctrlKey: true }),
						new KeyboardEvent("keydown", { ...opts, metaKey: true, key: "=" }),
					].every((e) => !target.dispatchEvent(e)) && visualViewport.scale === 1
				);
			}),
			true,
		);

		if (url) {
			const client = await page.context().newCDPSession(page);
			await client.send("Page.enable");
			const manifest = await client.send("Page.getAppManifest");
			const app = JSON.parse(manifest.data);
			assert.equal(app.name, "Shattered Skies");
			assert.equal(app.id, "/");
			assert.equal(new URL(app.start_url, url).href, url);
			assert.deepEqual(manifest.errors, []);
			await choose("settings");
			await page.getByText("Ready to play offline").waitFor({ timeout: 90000 });
			assert.deepEqual(
				(await client.send("Page.getInstallabilityErrors")).installabilityErrors,
				[],
			);
			await page.context().setOffline(true);
			await page.reload({ waitUntil: "domcontentloaded" });
			await ready();
		}
		await choose("new");
		if (!url) {
			await offer();
			assert.equal(await page.evaluate(() => sessionStorage.reloaded), undefined);
		}
		await keys("map"); // Start from anywhere on the New match screen.
		const before = await saved();
		await keys("back");
		if (url) {
			const home = new URL("/", url).href;
			await choose("website");
			await page.waitForURL(home);
			await page.locator(".intro .cta").waitFor();
			assert.deepEqual((await saved()).g, before.g);
			await page.close();
			const offline = await context.newPage();
			await offline.goto(new URL("/", url).href, { waitUntil: "domcontentloaded" });
			await offline.locator("nav a[href='./play/']").click();
			await offline.waitForURL(url);
			await offline.locator('[data-action="continue"]').click();
			assert.deepEqual(
				await offline.evaluate(() => JSON.parse(localStorage["cascades-match-v1"])),
				before,
			);
			assert.equal(await offline.locator("body.launch").count(), 0);
			// Even a standalone window can visit the website. Only opening
			// the app through the manifest should start at /play/.
			const shortcut = await context.newPage();
			await shortcut.addInitScript(() =>
				Object.defineProperty(navigator, "standalone", { value: true }),
			);
			await shortcut.goto(url);
			await shortcut.waitForSelector('[data-action="continue"]');
			await shortcut.locator('[data-action="website"]').tap();
			await shortcut.waitForURL(home);
			await shortcut.locator(".intro .cta").waitFor();
			await shortcut.reload();
			await shortcut.locator(".intro .cta").waitFor();
			assert.equal(shortcut.url(), home);
			console.log(
				"Homepage, app launch, offline play, return to website and resume passed.",
			);
		} else {
			await page.evaluate(() => {
				window.setItem = Storage.prototype.setItem;
				Storage.prototype.setItem = () => {
					throw new Error("storage full");
				};
			});
			await choose("update");
			assert.match(await page.locator("#modal").innerText(), /Couldn’t save/);
			assert.equal(await page.evaluate(() => sessionStorage.reloaded), undefined);
			await page.evaluate(() => {
				Storage.prototype.setItem = window.setItem;
			});
			await Promise.all([page.waitForEvent("domcontentloaded"), choose("update")]);
			await page.waitForSelector('[data-action="resume"]');
			assert.equal(await page.evaluate(() => sessionStorage.reloaded), "yes");
			const after = await saved();
			delete after.updateStamp;
			assert.deepEqual(after, before);
			await page.reload();
			await ready();
			await choose("help");
			await offer();
			await Promise.all([page.waitForEvent("domcontentloaded"), keys("back")]);
			await ready();
			console.log(
				"Page zoom, deferred reload, storage failure, resume and title update passed.",
			);
		}
		assert.deepEqual(errors, []);
	} finally {
		await context.close();
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
