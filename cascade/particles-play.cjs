const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");

(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({
			viewport: { width: 1280, height: 720 },
		});
		const errors = [];
		const samples = [];
		page.on("pageerror", (e) => errors.push(e.message));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
			if (m.text().startsWith("MapBench ")) samples.push(m.text());
		});
		await page.addInitScript(() => {
			let now = 0,
				pending = [],
				glints = 0,
				pools = 0,
				triangles = 0;
			const proto = WebGL2RenderingContext.prototype;
			const draw = proto.drawArrays;
			proto.drawArrays = function (mode, start, count) {
				if (mode === this.POINTS) {
					if (count === 26) glints++;
					if (count === 64) pools++;
				}
				if (mode === this.TRIANGLES) triangles += count / 3;
				return draw.call(this, mode, start, count);
			};
			window.requestAnimationFrame = (f) => pending.push(f);
			window.advance = (count, dt = 80) => {
				for (let i = 0; i < count; i++) {
					glints = pools = triangles = 0;
					now += dt;
					const q = pending;
					pending = [];
					for (const f of q) f(now);
				}
				return { glints, pools, triangles };
			};
		});
		const url =
			pathToFileURL(__dirname + "/Kingdoms.html").href + "?test&tv&native&pad";
		await page.goto(url);
		const view = (...keys) =>
			page.evaluate((keys) => {
				for (const key of keys) tvAction(key, true);
				return advance(14);
			}, keys);
		const board = await view();
		assert.equal(board.glints, 1);
		assert.ok(board.pools > 0);
		// Up from the top of the turn menu wraps to Whole world, then Zoom in.
		const overview = await view("map", "up", "tour");
		assert.ok(await page.evaluate(() => inspectMatch().far));
		assert.equal(overview.pools, 8);
		const restored = await view("map", "up", "tour");
		assert.deepEqual(restored, board);
		assert.equal((await view("build")).glints, 0);
		await page.goto(url + "&benchmark");
		const stats = await page.evaluate(() => {
			const results = [];
			for (let i = 0; i < 6; i++) {
				advance(1, 500);
				if (i === 3) advance(1, 3000);
				advance(3, 500);
				results.push(advance(10, 500));
			}
			return results;
		});
		for (const [i, count] of [
			[0, 8],
			[3, 20],
		]) {
			assert.equal(stats[i].glints, 1);
			assert.equal(stats[i + 1].pools, count);
			assert.equal(stats[i + 2].pools, count);
			assert.ok(stats[i + 2].triangles < stats[i + 1].triangles * 0.6);
		}
		assert.ok(samples.includes("MapBench skipped stall 3000 ms"));
		assert.equal(samples.at(-1), "MapBench finished");
		assert.equal(
			await page.evaluate(() => localStorage.getItem("cascades-match-v1")),
			null,
		);
		assert.deepEqual(errors, []);
		console.log(
			"GPU spray, selection visibility, map detail, full-detail return and isolated benchmark passed",
			stats,
		);
	} finally {
		await browser.close();
	}
})();
