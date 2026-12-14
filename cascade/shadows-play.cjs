// Exercise the actual landscape without game UI. Count starts of the square
// shadow pass separately from normal frames and the baked sky cube.
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-gpu", "--enable-unsafe-swiftshader"],
	});
	try {
		const source = buildSync({
			stdin: {
				contents: `
					import { landscape } from "./crossing.js";
					import { newMatch } from "./routes.mjs";
					import { placements } from "./plots.mjs";
					window.setup = (n, tv) => {
						const view = landscape(tv),
							game = newMatch(724, n);
						const a =
							game.nodes.find((n) => n.home && n.river) ?? game.nodes.find((n) => n.home);
						const gl = document.querySelector("canvas").getContext("webgl2");
						const viewport = gl.viewport.bind(gl),
							size = tv ? 1024 : 2048;
						let passes = 0,
							t = 0;
						gl.viewport = (x, y, w, h) => {
							if (w === size && h === size) passes++;
							return viewport(x, y, w, h);
						};
						function draw(count = 1) {
							passes = 0;
							for (let i = 0; i < count; i++) view.render((t += 16.67), [], true);
							const err = gl.getError();
							if (err) throw Error("WebGL error " + err);
							return passes > 0;
						}
						view.load(game);
						view.filter(-1);
						view.cameraMode("board");
						view.focus(a, null, null, false, true);
						const c = { x: 640, y: 360 };
						view.gesture({ ...c, span: 1 }, { ...c, span: 2.6 });
						const results = { first: draw(), stable: draw(4) };
						window.check = () => {
							a.owner = (a.owner + 1) % n;
							view.sync();
							results.color = draw();
							a.built.push(placements(a, "Watchtower").next().value);
							view.sync();
							results.build = draw();
							const bridge = game.edges.find((e) => e.kind === "bridge");
							bridge.broken = !bridge.broken;
							view.sync();
							results.bridge = draw();
							view.filter(1);
							results.slice = draw();
							view.filter(-1);
							results.restore = draw();
							view.fly(1066915980);
							results.travel = draw(4);
							view.landCamera();
							results.return = draw();
							return results;
						};
					};
				`,
				resolveDir: __dirname,
			},
			write: false,
			bundle: true,
		}).outputFiles[0].text;
		for (const tv of [true, false]) {
			const p = await browser.newPage({
				viewport: { width: 1280, height: 720 },
			});
			const errors = [];
			p.on("pageerror", (e) => errors.push(e.message));
			p.on("console", (m) => {
				if (m.type() === "error") errors.push(m.text());
			});
			await p.route("https://game.test/**", (route) =>
				route.fulfill({
					contentType: "text/html",
					body: '<body style="margin:0"></body>',
				}),
			);
			await p.goto("https://game.test/?bloom=0" + (tv ? "&tv" : ""));
			await p.addScriptTag({ content: source });
			await p.evaluate((tv) => setup(tv ? 10 : 4, tv), tv);
			const result = await p.evaluate(() => check());
			assert.deepEqual(errors, []);
			assert.deepEqual(result, {
				first: true,
				stable: false,
				color: false,
				build: true,
				bridge: true,
				slice: true,
				restore: true,
				travel: false,
				return: false,
			});
			console.log(tv ? "TV" : "Desktop", "shadow cache passed");
			await p.close();
		}
	} finally {
		await browser.close();
	}
})();
