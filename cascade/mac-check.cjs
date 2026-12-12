const { chromium } = require("playwright");
(async () => {
	const browser = await chromium.launch({ channel: "chrome", headless: false });
	try {
		const page = await browser.newPage({
			viewport: { width: 1197, height: 768 },
			deviceScaleFactor: 2,
		});
		page.on("pageerror", (e) => console.error(e));
		await page.goto("file://" + __dirname + "/Cascades.html");
		await page.waitForTimeout(1200);
		await page.click("#tour");
		console.log(
			await page.evaluate(async () => {
				const canvas = document.querySelector("canvas"),
					gl = canvas.getContext("webgl2");
				const ext = gl.getExtension("WEBGL_debug_renderer_info");
				const intervals = [];
				let last;
				await new Promise((resolve) => {
					function measure(t) {
						if (last) intervals.push(t - last);
						last = t;
						if (
							document.body.classList.contains("clean") &&
							intervals.length < 3000
						)
							requestAnimationFrame(measure);
						else resolve();
					}
					requestAnimationFrame(measure);
				});
				intervals.sort((a, b) => a - b);
				return {
					renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
					buffer: [canvas.width, canvas.height],
					callbacks: intervals.length,
					perSecond:
						(1000 * intervals.length) / intervals.reduce((a, b) => a + b),
					p95: intervals[Math.floor(0.95 * intervals.length)],
				};
			}),
		);
	} finally {
		await browser.close();
	}
})();
