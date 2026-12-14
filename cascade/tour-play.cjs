const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
	const { newMatch, owned } = await import("./routes.mjs");
	const g = newMatch(728, 10);
	g.done = true;
	g.round = g.roundLimit;
	g.nodes.forEach((n, i) => {
		if (n.owner >= g.players && i % 5) n.owner = Math.floor(i / 4) % g.players;
	});
	const save = JSON.stringify({
		version: 3,
		g,
		id: owned(g)[0].id,
		index: 0,
		mood: 0,
	});
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({
			viewport: { width: 1280, height: 720 },
		});
		const errors = [];
		page.on("pageerror", (e) => {
			errors.push(e.message);
			console.log(e.stack?.slice(0, 380));
		});
		page.on("console", (m) => {
			if (m.type() === "error") console.log(m.text().slice(0, 220));
		});
		await page.addInitScript((save) => {
			localStorage.setItem("cascades-match-v1", save);
			localStorage.setItem("cascades-guide-v1", "seen");
			localStorage.setItem("sky-effects", "off");
			localStorage.setItem("sky-ambience", "on");
			localStorage.setItem("sky-anthem", "on");
			window.performances = 0;
			window.finishes = 0;
			const proto = AudioBufferSourceNode.prototype,
				start = proto.start,
				stop = proto.stop;
			proto.start = function (...args) {
				if (this.buffer?.duration > 60 && !this.loop) window.performances++;
				return start.apply(this, args);
			};
			proto.stop = function (...args) {
				if (this.buffer?.duration > 60) window.finishes++;
				return stop.apply(this, args);
			};
		}, save);
		await page.goto(
			process.env.PLAY_URL ||
				pathToFileURL(__dirname + "/../site/play/index.html").href + "?tv&pad",
		);
		await page.waitForFunction(() => !!window.tvAction);
		const pad = async (...buttons) =>
			page.evaluate(
				(buttons) => buttons.forEach((b) => tvAction(b, true)),
				buttons,
			);
		const snap = async (name) => {
			if (process.env.SHOTS)
				await page.screenshot({
					path: process.env.SHOTS + "/" + name + ".png",
				});
		};
		const saved = () =>
			page.evaluate(() => localStorage.getItem("cascades-match-v1"));
		const before = await saved();
		await page.locator('[data-action="fly"]').click();
		await page.waitForSelector("#flightRoute h1");
		await page.waitForTimeout(600);
		// Reproduce a transient GPU reset during a title tour. Verify that
		// rendering actually resumes, rather than just counting animation ticks.
		if (!process.env.PLAY_URL) {
			const restored = page.waitForEvent("console", {
				predicate: (msg) => msg.text() === "Skies graphics restored",
				timeout: 15000,
			});
			await page.evaluate(() => {
				const canvas = document.querySelector("canvas");
				const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
				const reset = gl.getExtension("WEBGL_lose_context");
				canvas.addEventListener("webglcontextlost", () => {
					setTimeout(() => reset.restoreContext(), 100);
				}, { once: true });
				reset.loseContext();
			});
			await restored;
			await page.waitForFunction(() => {
				const canvas = document.querySelector("canvas");
				const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
				const pixel = new Uint8Array(4);
				gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
				return pixel[0] + pixel[1] + pixel[2] > 0;
			}, null, { timeout: 15000 });
			assert.equal(await saved(), before);
			console.log("Title flight resumed drawing after WebGL context loss");
		}
		await pad("back");
		assert.equal(await page.evaluate(() => performances), 0);
		assert.equal(await saved(), before);
		await page.locator('[data-action="continue"]').click();
		const result = await page.locator("#order").innerText();
		console.log(result);
		assert.match(await page.locator("#keys").innerText(), /Fly the isles/);
		await snap("victory");
		await pad("tour");
		await page.waitForSelector("#flightRoute h1", { timeout: 8000 });
		assert.ok(await page.locator("#order").isHidden());
		const first = await page.locator("#flightRoute").textContent();
		await page.waitForTimeout(1500);
		await snap("flight");
		await page.waitForFunction(() => performances === 1, null, {
			timeout: 5000,
		});
		console.log(first);
		await pad("right", "right");
		assert.match(await page.locator("#flightHints").innerText(), /2×/);
		await page.waitForFunction(
			(first) => document.querySelector("#flightRoute").textContent !== first,
			first,
			{ timeout: 45000 },
		);
		await page.waitForTimeout(1500);
		await snap("flight-next");
		await pad("tour");
		await page.setViewportSize({ width: 1100, height: 720 });
		await page.waitForTimeout(400);
		await snap("flight-resize");
		await pad("back");
		assert.deepEqual(
			await page.evaluate(() => [performances, finishes]),
			[1, 1],
		);
		assert.equal(await page.locator("#order").innerText(), result);
		assert.equal(await saved(), before);
		await page.keyboard.press("Enter");
		await page.waitForFunction(() =>
			document.body.classList.contains("flying"),
		);
		await page.keyboard.press("Escape");
		assert.equal(await saved(), before);
		await pad("right");
		assert.match(await page.locator("#keys").innerText(), /Next world/);
		await pad("left", "back");
		assert.ok(await page.locator("#modal").isVisible());
		assert.deepEqual(errors, []);
		console.log(
			"Victory-only score, ambience, 10-player tour, route change, speed, resize, reentry, final scores and save passed",
		);
	} finally {
		await browser.close();
	}
})();
