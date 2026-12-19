// Work the list of choices the way a player does: step down to one and press OK.
const assert = require("node:assert/strict");
const press = (page, pad, ...keys) =>
	page.evaluate(([keys, pad]) => keys.forEach((k) => tvAction(k, pad)), [keys, pad]);
const chosen = (page) => page.locator("#list .chosen b").innerText();
async function choose(page, name, pad = false) {
	const count = await page.locator("#list .act").count();
	for (let i = 0; i < count; i++) {
		if ((await chosen(page)).includes(name)) return press(page, pad, "tour");
		await press(page, pad, "down");
	}
	assert.fail("No " + name + " in " + (await page.locator("#list").innerText()));
}
// Put the cursor on an island without walking there.
const aim = (page, id) =>
	page.evaluate((id) => {
		inspectMatch().picked.island = id;
	}, id);
// Look one step in each direction for an island that offers this.
async function seek(page, name, pad = false) {
	// Saved games open without the inspector. One island makes LB lead home.
	const start = await page.evaluate(() => window.inspectMatch?.().picked.island);
	for (const way of ["left", "up", "right", "down"]) {
		await press(page, pad, way, "tour");
		if ((await page.locator("#list").isVisible()) && (await page.locator("#list").innerText()).includes(name))
			return page.evaluate(() => window.inspectMatch?.().picked.island);
		if (await page.locator("#list").isVisible()) await press(page, pad, "back");
		if (start === undefined) await press(page, pad, "lb");
		else await aim(page, start);
	}
	assert.fail("No " + name + " next to island " + start);
}
module.exports = { aim, choose, chosen, seek };
