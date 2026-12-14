const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-gpu", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({
			viewport: { width: 1280, height: 720 },
			deviceScaleFactor: 1.5,
		});
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		await page.addInitScript(() => {
			// Advance the game clock explicitly so slow/fast tests are deterministic.
			let pending = [],
				clock = 0;
			window.requestAnimationFrame = (f) => pending.push(f);
			window.advance = (frames, dt) => {
				for (let i = 0; i < frames; i++) {
					clock += dt;
					const next = pending;
					pending = [];
					for (const cb of next) cb(clock);
				}
			};
			window.copies = 0;
			const proto = WebGL2RenderingContext.prototype;
			const copy = proto.copyTexSubImage2D;
			proto.copyTexSubImage2D = function (...args) {
				window.copies++;
				// A bright stripe on flat gray isolates spill from global grading.
				if (window.stripe) {
					const gl = this;
					gl.clearColor(0.08, 0.08, 0.08, 1);
					gl.clear(gl.COLOR_BUFFER_BIT);
					gl.enable(gl.SCISSOR_TEST);
					gl.scissor(956, 0, 8, gl.drawingBufferHeight);
					gl.clearColor(1, 0.12, 0.18, 1);
					gl.clear(gl.COLOR_BUFFER_BIT);
					gl.disable(gl.SCISSOR_TEST);
				}
				return copy.apply(this, args);
			};
		});
		const open = async (query) => {
			await page.goto(
				pathToFileURL(__dirname + "/Kingdoms.html").href + "?test&" + query,
			);
			await page.waitForFunction(() => !!window.inspectMatch, null, {
				polling: 50,
			});
		};
		const draw = (count, dt) =>
			page.evaluate(
				([count, dt]) => {
					const start = copies;
					advance(count, dt);
					const gl = document.querySelector("canvas").getContext("webgl2");
					if (gl.getError()) throw Error("WebGL error");
					return copies - start;
				},
				[count, dt],
			);

		if (process.env.BENCH) {
			for (const flag of ["0", "1", "1", "0"]) {
				await open("bloom=" + flag);
				const result = await page.evaluate(() => {
					const gl = document.querySelector("canvas").getContext("webgl2");
					const pixel = new Uint8Array(4);
					const batch = () => {
						const start = performance.now();
						advance(12, 16.67);
						// Finish outstanding GPU work once per batch, outside the game.
						gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
						return (performance.now() - start) / 12;
					};
					batch();
					const ms = Array.from({ length: 7 }, batch).sort((x, y) => x - y);
					return { median: ms[3], ms, copies };
				});
				console.log("1080p bloom=" + flag, result);
				assert.equal(result.copies, flag === "1" ? 96 : 0);
			}
		}
		await open("bloom=1");
		const profile = await page.evaluate(() => {
			window.stripe = true;
			advance(1, 16);
			const gl = document.querySelector("canvas").getContext("webgl2");
			return [0, 10, 32, 160].map((offset) => {
				const pixel = new Uint8Array(4);
				gl.readPixels(
					960 + offset,
					540,
					1,
					1,
					gl.RGBA,
					gl.UNSIGNED_BYTE,
					pixel,
				);
				return Array.from(pixel.slice(0, 3));
			});
		});
		console.log("Red stripe RGB at 0, 10, 32 and 160 px", profile);
		const [center, near, far, background] = profile;
		assert.ok(center[0] > near[0] && near[0] > far[0]);
		assert.ok(far[0] > background[0] + 20 && far[0] > far[1] + 20);
		assert.ok(background.every((v) => Math.abs(v - 20) <= 1));
		await open("tv&bloom=1");
		assert.equal(await draw(2, 16), 0);
		await open("bloom=0");
		assert.equal(await draw(2, 16), 0);
		await open("");
		assert.equal(await draw(40, 33), 0);
		assert.equal(await draw(40, 16), 4);
		await page.setViewportSize({ width: 910, height: 615 });
		assert.equal(await draw(3, 16), 3);
		await draw(65, 34);
		assert.equal(await draw(2, 16), 0);
		assert.deepEqual(errors, []);
		console.log(
			"TV bypass, opt-out, automatic bloom, resize and slow-frame fallback passed",
		);
	} finally {
		await browser.close();
	}
})();
