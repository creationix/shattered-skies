const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio"],
	});
	try {
		const p = await browser.newPage({
			viewport: { width: 1220, height: 1000 },
		});
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		await p.goto(pathToFileURL(__dirname + "/Results.html").href);
		assert.deepEqual(errors, []);
		console.log(await p.locator("#count").innerText());
		await p.screenshot({ path: "balance/results.png" });
		for (const mode of ["rivals", "triangle", "duel", "practice", "alliance"]) {
			await p.selectOption("#mode", mode);
			for (const combat of ["fixed", "chance"]) {
				await p.click("[data-mode=" + combat + "]");
				assert.equal(await p.locator("svg").count(), 1);
				assert.deepEqual(errors, []);
				const { g, variant } = await p.evaluate(
					({ mode, combat }) => {
						const d =
							data[
								["duel", "alliance"].includes(mode)
									? "initiative-" + combat
									: mode === "triangle"
										? "front-" + combat
										: combat
							];
						return {
							g: d.buckets[mode].mixed.example,
							variant: d.meta.variant || "v1",
						};
					},
					{ mode, combat },
				);
				const { simulate, world } = await import("./match.mjs");
				assert.deepEqual(
					simulate(world(g.seed), mode, g.lineup, null, { variant, combat })
						.history,
					g.history,
				);
			}
		}
		console.log("All ten dashboard views and replay scores verified");
	} finally {
		await browser.close();
	}
})();
