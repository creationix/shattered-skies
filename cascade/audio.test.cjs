// Render sound effects offline without speaker output.
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
(async () => {
	const browser = await chromium.launch({
		channel: "chrome",
		args: ["--mute-audio"],
	});
	try {
		const page = await browser.newPage();
		const source = buildSync({
			entryPoints: [__dirname + "/effects.js"],
			bundle: true,
			loader: { ".mp3": "base64" },
			write: false,
			globalName: "audio",
		}).outputFiles[0].text;
		await page.addScriptTag({ content: source });
		const peaks = await page.evaluate(async () => {
			const result = {};
			for (const k of [
				"idle",
				"open",
				"build",
				"clock",
				"repair",
				"capture",
				"repelled",
				"win",
				"cut",
				"squall",
				"quake",
				"rain",
				"tailwind",
				"updraft",
				"revive",
				"air",
				"cancel",
				"victory",
				"musicOff",
				"mute",
			]) {
				const render = new OfflineAudioContext(1, 48000 * 3, 48000);
				window.AudioContext = function () {
					return new Proxy(render, {
						get(target, key) {
							if (key === "close") return () => {};
							if (key === "state") return "running";
							const value = target[key];
							return typeof value === "function" ? value.bind(target) : value;
						},
						set(target, key, value) {
							target[key] = value;
							return true;
						},
					});
				};
				audio.unlock();
				if (audio.effectsSetting() !== "On") throw Error("Effects default");
				if (k === "air") audio.toggleAmbience();
				if (k === "cancel") {
					audio.toggleAmbience();
					const starting = audio.playAnthem();
					audio.stopAnthem();
					await starting;
				}
				if (k === "victory") await audio.playAnthem();
				if (k === "musicOff") {
					audio.toggleAnthem();
					await audio.playAnthem();
				}
				if (k === "mute") audio.toggleEffects();
				if (k !== "idle") audio.sound(k === "mute" ? "capture" : k);
				const samples = (await render.startRendering()).getChannelData(0);
				let peak = 0;
				for (const x of samples) peak = Math.max(peak, Math.abs(x));
				result[k] = peak;
				window.dispatchEvent(new Event("pagehide"));
			}
			return result;
		});
		console.log(peaks);
		assert.equal(peaks.idle, 0);
		assert.equal(peaks.mute, 0);
		assert.equal(peaks.cancel, 0);
		assert.equal(peaks.musicOff, 0);
		assert.ok(peaks.air > 0 && peaks.air < 0.25);
		assert.ok(peaks.victory > 0.005 && peaks.victory < 1);
		for (const [k, peak] of Object.entries(peaks))
			if (
				![
					"idle",
					"mute",
					"open",
					"air",
					"cancel",
					"musicOff",
					"victory",
				].includes(k)
			)
				assert.ok(peak > peaks.open * 2 && peak < 1, k);
	} finally {
		await browser.close();
	}
})();
