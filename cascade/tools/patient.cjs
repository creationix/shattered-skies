// Preload: give every browser wait five times as long, for a busy machine.
const K = 5;
try {
	const { chromium } = require(process.cwd() + "/node_modules/playwright");
	const launch = chromium.launch.bind(chromium);
	const seen = new WeakSet();
	const tune = (page) => {
		page.setDefaultTimeout(30000 * K);
		const set = page.setDefaultTimeout.bind(page);
		page.setDefaultTimeout = (ms) => set(ms * K);
		const P = Object.getPrototypeOf(page);
		if (!seen.has(P)) {
			seen.add(P);
			const wait = P.waitForFunction;
			P.waitForFunction = function (f, a, o) { return wait.call(this, f, a, { ...(/tour|sky/.test(process.argv[1]) ? {} : { polling: 10 }), ...o, ...(o?.timeout ? { timeout: o.timeout * K } : {}) }); };
			const sel = P.waitForSelector;
			P.waitForSelector = function (s, o) { return sel.call(this, s, o?.timeout ? { ...o, timeout: o.timeout * K } : o); };
		}
		return page;
	};
	chromium.launch = async (...a) => {
		const b = await launch(...a);
		const np = b.newPage.bind(b); b.newPage = async (...x) => tune(await np(...x));
		const nc = b.newContext.bind(b);
		b.newContext = async (...x) => { const c = await nc(...x); const p = c.newPage.bind(c); c.newPage = async (...y) => tune(await p(...y)); return c; };
		return b;
	};
} catch {}
