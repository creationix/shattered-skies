const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio", "--enable-unsafe-swiftshader"],
	});
	try {
		const p = await browser.newPage({ viewport: { width: 1400, height: 875 } });
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		p.on("console", (m) => console.log(m.text().slice(0, 800)));
		await p.goto("file://" + __dirname + "/Cascades.html?test");
		const snap = async (name) => {
			await p.evaluate(() => preview.draw(2400));
			await p.screenshot({ path: name + ".png" });
		};
		console.log(
			await p.evaluate(() => [
				preview.world().map((w) => w.tiles.length),
				preview.links().map(([a, b]) => [a.island.id, b.island.id]),
			]),
		);
		await snap("overview");
		await p.keyboard.press("h");
		await p.evaluate(() => preview.view(-4, 2.86, 0, 0.69, 0.53, 0.635));
		await snap("falls");
		await p.evaluate(() => preview.view(-3, 2.8, 0, 0, 0.26, 0.29));
		await snap("falls-side");
		await p.keyboard.press("h");
		await p.click("#look");
		await p.keyboard.press("t");
		await p.keyboard.press("5");
		await snap("plan");
		const press = (k) => p.keyboard.press(k);
		const click = (t) => p.mouse.click(...t);
		const position = await p.evaluate(() => {
			const t =
				preview
					.world()[1]
					.tiles.find(
						(t) => !t.site && t.z === 2 && Math.abs(t.x) < 2 && !t.woods,
					) ||
				preview
					.world()[1]
					.tiles.find((t) => !t.site && t.z === 2 && Math.abs(t.x) < 2);
			window.target = t;
			return preview.screen(t);
		});
		await press("7");
		await click(position);
		assert.equal(await p.evaluate(() => target.island.owner), 2);
		assert.deepEqual(await p.locator("#owners b").allTextContents(), [
			"4",
			"3",
			"5",
			"4",
		]);
		await press("z");
		assert.equal(await p.evaluate(() => target.island.owner), 1);
		await press("2");
		await click(position);
		assert.equal(await p.evaluate(() => target.site), "Factory");
		await press("6");
		await click(position);
		assert.equal(await p.evaluate(() => target.site), "");
		await press("z");
		assert.equal(await p.evaluate(() => target.site), "Factory");
		await press("z");
		assert.equal(await p.evaluate(() => target.site), "");
		const pair = await p.evaluate(() =>
			preview
				.links()
				.find(([a, b]) => a.island.id === 4)
				.map(preview.screen),
		);
		const before = await p.evaluate(() => preview.links().length);
		await click(pair[0]);
		assert.equal(await p.evaluate(() => preview.links().length), before - 1);
		await press("5");
		await click(pair[0]);
		await click(pair[1]);
		assert.equal(await p.evaluate(() => preview.links().length), before);
		await press("z");
		await press("z");
		await p.click("#layer");
		assert.equal(
			await p.evaluate(() => preview.world()[0].group.visible),
			false,
		);
		await p.click("#layer");
		assert.equal(
			await p.evaluate(
				() => preview.world().filter((w) => w.group.visible).length,
			),
			1,
		);
		await press("4");
		await press("ArrowUp");
		assert.equal(
			await p.evaluate(() => preview.world()[2].group.visible),
			true,
		);
		await press("Enter");
		assert.equal(
			await p.evaluate(() =>
				preview.world()[2].tiles.some((t) => t.site === "Farm"),
			),
			true,
		);
		await press("z");
		await p.click("#reset");
		await p.click("#look");
		await p.keyboard.press("n");
		await p.keyboard.press("h");
		await p.evaluate(() => preview.view(1, 0, 0, -0.51, 0.42, 0.91));
		await snap("dusk");
		const result = await p.evaluate(() => {
			const counts = [];
			for (let i = 0; i < 12; i++) {
				document.querySelector("#seed").click();
				const islands = preview.world();
				if (
					islands.length !== 19 ||
					islands.filter((w) => w.border).length !== 16
				)
					throw Error("Territories");
				if (!islands.every((w) => w.tiles.every((t) => Number.isFinite(t.y))))
					throw Error("Invalid site");
				for (const [a, b] of preview.links()) {
					if (
						a.site ||
						b.site ||
						a.island.Y !== b.island.Y ||
						(a.x !== b.x && a.z !== b.z)
					)
						throw Error("Invalid bridge");
				}
				counts.push(preview.links().length);
			}
			return counts;
		});
		console.log("Bridge counts across new seeds", result);
		await p.goto("file://" + __dirname + "/Cascades.html");
		await p.click("#tour");
		assert.equal(await p.locator("body").getAttribute("class"), "clean");
		await p.waitForFunction(
			() => document.querySelector("canvas").width > 1000,
		);
		await p.keyboard.press("Escape");
		await p.click("#reset");
		assert.equal(await p.locator("#tour").textContent(), "Tour");
		assert.deepEqual(errors, []);
	} finally {
		await browser.close();
	}
})();
