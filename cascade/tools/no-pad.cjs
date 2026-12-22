// Preload: hide a real controller attached to the test machine from every page.
// A test that plays a pad sets its own navigator.getGamepads afterwards.
const { chromium } = require(process.cwd() + "/node_modules/playwright");
const hide = async (target) => {
	await target.addInitScript(() => {
		navigator.getGamepads = () => [];
	});
	return target;
};
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
	const b = await launch(...a);
	const np = b.newPage.bind(b);
	b.newPage = async (...x) => hide(await np(...x));
	const nc = b.newContext.bind(b);
	b.newContext = async (...x) => hide(await nc(...x));
	return b;
};
const persistent = chromium.launchPersistentContext.bind(chromium);
chromium.launchPersistentContext = async (...a) => hide(await persistent(...a));
