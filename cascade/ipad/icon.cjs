// Run from cascade/ with node ipad/icon.cjs. iOS applies its own corner mask.
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");

(async () => {
	const read = (name) => readFileSync("tv/res/drawable/" + name + ".xml", "utf8");
	const [bottom, top] = read("sky").match(/#[0-9A-F]{6}/gi);
	const facets = Array.from(
		read("crown").matchAll(/android:fillColor="(#[0-9A-F]+)" android:pathData="([^"]+)"/gi),
		([, fill, path]) => `<path fill="${fill}" d="${path}"/>`,
	);
	if (!facets.length) throw new Error("Missing crown paths");
	const browser = await chromium.launch({ channel: "chrome" });
	try {
		const page = await browser.newPage();
		await page.setContent(`<!doctype html><style>
			body { margin:0; background:linear-gradient(${top},${bottom}) }
			svg { display:block; width:100vw }
		</style><svg viewBox="0 0 1024 1024">${facets.join("")}</svg>`);
		for (const [size, path] of [
			[1024, "ipad/Assets.xcassets/AppIcon.appiconset/Skies.png"],
			[180, "../site/icons/180.png"],
		]) {
			await page.setViewportSize({width: size, height: size});
			await page.screenshot({path});
		}
	} finally {
		await browser.close();
	}
})();
