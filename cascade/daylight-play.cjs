const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		// Observe the colors actually sent to the GPU. Step the render clock
		// independently of the turn clock to test fades on slow machines too.
		await page.addInitScript(() => {
			localStorage.setItem("sky-lighting", "2");
			const gl = WebGL2RenderingContext.prototype;
			const locate = gl.getUniformLocation, send = gl.uniform3f;
			const names = new WeakMap();
			window.colors = {};
			gl.getUniformLocation = function (program, name) {
				const loc = locate.call(this, program, name);
				if (loc) names.set(loc, name);
				return loc;
			};
			gl.uniform3f = function (loc, x, y, z) {
				const name = names.get(loc);
				if (name === "horizon" || name === "deep") colors[name] = [x, y, z];
				return send.call(this, loc, x, y, z);
			};
			window.clock = 1000;
			const frame = window.requestAnimationFrame.bind(window);
			window.requestAnimationFrame = (fn) => frame(() => fn(window.clock));
		});
		const url = pathToFileURL(__dirname + "/Kingdoms.html").href + "?tv";
		const ready = () => page.waitForFunction(() => !!window.colors?.horizon);
		const step = (state, elapsed = 20000) =>
			page.evaluate(async ({ state, elapsed }) => {
				Object.assign(inspectMatch().g, state);
				window.clock += elapsed;
				await new Promise(requestAnimationFrame);
				return colors;
			}, { state, elapsed });
		const rgb = (v) => v.map((x) => Math.round(255 * x));
		const sunrise = [255, 206, 147], day = [154, 231, 240], sunset = [183, 94, 133];
		const shot = async (name) => {
			if (process.env.SHOTS)
				await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
		};
		await page.goto(url + "&test");
		await ready();
		const first = await step({});
		assert.deepEqual(rgb(first.horizon), sunrise);
		await shot("sunrise");
		const mid = await step({ players: 3, roundLimit: 5, round: 3, player: 1 }, 800);
		assert.ok(mid.horizon[0] < 1 && mid.horizon[0] > day[0] / 255);
		const noon = await step({});
		assert.deepEqual(rgb(noon.horizon), day);
		assert.deepEqual(await step({ orders: 1 }), noon);
		await shot("day");
		const late = await step({ player: 2 });
		assert.ok(late.horizon[1] < noon.horizon[1]);
		const last = await step({ players: 10, roundLimit: 50, round: 50, player: 9 });
		assert.deepEqual(rgb(last.horizon), sunset);
		assert.ok(last.deep[1] < first.deep[1]);
		await shot("sunset");
		await step({ round: 1, player: 0, players: 4 });
		assert.deepEqual(await step({ done: true }), last);
		await page.evaluate(() => {
			const { g, id } = inspectMatch();
			Object.assign(g, { done: false, players: 4, round: 26, player: 0 });
			localStorage.setItem("cascades-match-v1", JSON.stringify({ g, id, version: 3, mood: 2 }));
		});
		await page.goto(url);
		await ready();
		// On a busy machine the sky is drawn once before the saved match loads.
		await page.waitForFunction(
			(day) => colors.horizon.map((x) => Math.round(255 * x)).join() === day.join(),
			day,
		);
		assert.deepEqual(errors, []);
		console.log("Sunrise, handoff fade, noon, sunset, early win and 50-round restore passed");
	} finally {
		await browser.close();
	}
})();
