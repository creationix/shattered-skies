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
		page.on("pageerror", (e) => {
			errors.push(e.message);
			console.error(e.message);
		});
		page.on("console", (m) => {
			if (m.type() === "error") {
				errors.push(m.text());
				console.error(m.text().slice(0, 1350));
			}
		});
		await page.addInitScript(() => {
			let frame = [],
				t = 0;
			window.requestAnimationFrame = (f) => frame.push(f);
			window.advance = (n, dt = 16.667) => {
				for (let i = 0; i < n; i++) {
					const next = frame;
					frame = [];
					t += dt;
					for (const f of next) f(t);
				}
			};
			const proto = WebGL2RenderingContext.prototype;
			const set = proto.uniform2f,
				find = proto.getUniformLocation;
			const sun = new Set();
			proto.getUniformLocation = function (program, name) {
				const loc = find.call(this, program, name);
				if (name === "sunUV") sun.add(loc);
				return loc;
			};
			proto.uniform2f = function (loc, x, y) {
				if (sun.has(loc)) window.sun = [x, y];
				return set.call(this, loc, x, y);
			};
			window.start = (seed) => {
				const rand = Math.random;
				Math.random = () => seed / 4294967296;
				document.querySelector('[data-action="fly"]').click();
				Math.random = rand;
				advance(1);
			};
		});
		const run = async (flag) => {
			await page.goto(
				pathToFileURL(__dirname + "/Kingdoms.html").href +
					"?bloom=1&lens=" +
					flag,
			);
			await page.waitForFunction(() => !!window.tvAction, null, {
				polling: 50,
			});
			const result = await page.evaluate(
				({ seed, search, bench }) => {
					const canvas = document.querySelector("canvas"),
						gl = canvas.getContext("webgl2"),
						pixel = new Uint8Array(4);
					const renderer = gl.getExtension("WEBGL_debug_renderer_info");
					if (search) {
						const matches = [];
						for (let i = 1; i < 72; i++) {
							start(i * 17781933);
							if (
								window.sun?.[0] > 0.08 &&
								window.sun[0] < 0.92 &&
								window.sun[1] > 0.07 &&
								window.sun[1] < 0.93
							) {
								gl.readPixels(
									canvas.width * window.sun[0],
									canvas.height * window.sun[1],
									1,
									1,
									gl.RGBA,
									gl.UNSIGNED_BYTE,
									pixel,
								);
								matches.push([i * 17781933, window.sun, [...pixel]]);
							}
							tvAction("back");
						}
						return matches;
					}
					start(seed);
					function time() {
						const t = performance.now();
						advance(12);
						gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
						if (gl.getError()) throw Error("WebGL error");
						return (performance.now() - t) / 12;
					}
					time();
					const times = Array.from({ length: bench ? 9 : 1 }, time).sort(
						(a, b) => a - b,
					);
					return {
						renderer:
							renderer && gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL),
						size: [canvas.width, canvas.height],
						sun: window.sun,
						median: times[times.length >> 1],
						times,
					};
				},
				{
					seed: Number(process.env.SEED || 1066915980),
					search: !!process.env.SEARCH,
					bench: !!process.env.BENCH,
				},
			);
			console.log(flag, JSON.stringify(result));
			if (!process.env.SEARCH) {
				assert.deepEqual(result.size, [1920, 1080]);
				if (process.env.SHOTS) {
					await page.addStyleTag({
						content: "#flight {display:none!important}",
					});
					await page.screenshot({
						path: process.env.SHOTS + "/lens-" + flag + ".png",
						animations: "disabled",
					});
				}
				await page.setViewportSize({ width: 1012, height: 670 });
				await page.evaluate(() => {
					advance(2);
					tvAction("back");
					advance(2);
					if (!document.querySelector("#modal.front nav"))
						throw Error("could not leave flight");
					if (document.querySelector("canvas").getContext("webgl2").getError())
						throw Error("Resize GL error");
				});
				await page.setViewportSize({ width: 1280, height: 720 });
			}
			assert.deepEqual(errors, []);
		};
		for (const f of process.env.SEARCH
			? ["flare"]
			: process.env.BENCH
				? ["0", "flare", "1", "1", "flare", "0"]
				: ["0", "flare", "1"])
			await run(f);
	} finally {
		await browser.close();
	}
})();
